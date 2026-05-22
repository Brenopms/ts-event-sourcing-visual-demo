import { createAggregate, loadAggregate } from "@ts-event-sourcing/core";
import { describe, expect, test } from "vitest";
import { store } from "../store/event-store";
import {
	createItemCommand,
	dispatchItemCommand,
	dispatchItemHandler,
	inventoryItemAggregate,
	pickItemCommand,
	shipItemCommand,
	shipItemHandler,
	storeItemCommand,
	storeItemHandler,
} from "./inventory-item";
import type { InventoryItemEvent, InventoryItemState } from "./types";

function fold(events: InventoryItemEvent[]): InventoryItemState {
	return events.reduce(
		(state, event) => inventoryItemAggregate.reduce(state, event),
		inventoryItemAggregate.initialState,
	);
}

describe("InventoryItem aggregate reducer", () => {
	test("two-step shipping: Ship moves to ShippingDock, Dispatch moves to Dispatched", () => {
		const events: InventoryItemEvent[] = [
			{ type: "ItemCreated", sku: "SHIP-001", quantity: 5 },
			{ type: "ItemStored", sku: "SHIP-001", zone: "Storage" },
			{ type: "ItemPicked", sku: "SHIP-001" },
			{ type: "ItemShipped", sku: "SHIP-001" },
		];

		const afterShip = fold(events);
		expect(afterShip.zone).toBe("ShippingDock");
		expect(afterShip.status).toBe("Available");

		const afterDispatch = inventoryItemAggregate.reduce(afterShip, {
			type: "ItemDispatched",
			sku: "SHIP-001",
		});
		expect(afterDispatch.zone).toBe("Dispatched");
		expect(afterDispatch.status).toBe("Dispatched");
	});

	test("return path: ItemReturned moves item back to Storage", () => {
		const events: InventoryItemEvent[] = [
			{ type: "ItemCreated", sku: "RET-001", quantity: 5 },
			{ type: "ItemReceived", sku: "RET-001", quantity: 5 },
			{ type: "ItemStored", sku: "RET-001", zone: "Storage" },
			{ type: "ItemPicked", sku: "RET-001" },
			{ type: "ItemReturned", sku: "RET-001", reason: "Damaged" },
		];

		const state = fold(events);

		expect(state.zone).toBe("Storage");
		expect(state.sku).toBe("RET-001");
	});

	test("full lifecycle: item moves through all zones and ends at Dispatched", () => {
		const events: InventoryItemEvent[] = [
			{ type: "ItemCreated", sku: "ABC-001", quantity: 10 },
			{ type: "ItemStored", sku: "ABC-001", zone: "Storage" },
			{ type: "ItemPicked", sku: "ABC-001" },
			{ type: "ItemShipped", sku: "ABC-001" },
			{ type: "ItemDispatched", sku: "ABC-001" },
		];

		const state = fold(events);

		expect(state.sku).toBe("ABC-001");
		expect(state.quantity).toBe(10);
		expect(state.zone).toBe("Dispatched");
		expect(state.status).toBe("Dispatched");
	});
});

describe("Command handlers", () => {
	test("storeItemHandler returns Ok with ItemStored when item is in Receiving", () => {
		const state: InventoryItemState = {
			sku: "ABC-001",
			quantity: 10,
			zone: "Receiving",
			status: "Available",
		};

		const result = storeItemHandler({ state, command: {} });

		expect(result.ok).toBe(true);
		if (result.ok) {
			expect(result.value).toEqual([
				{ type: "ItemStored", sku: "ABC-001", zone: "Storage" },
			]);
		}
	});

	test("shipItemHandler returns Err when item has not been picked yet", () => {
		const state: InventoryItemState = {
			sku: "ABC-001",
			quantity: 10,
			zone: "Receiving",
			status: "Available",
		};

		const result = shipItemHandler({ state, command: {} });

		expect(result.ok).toBe(false);
		if (!result.ok) {
			expect(result.error).toEqual({
				type: "CannotShipBeforePicking",
			});
		}
	});

	test("dispatchItemHandler returns Ok with ItemDispatched when item is in ShippingDock", () => {
		const state: InventoryItemState = {
			sku: "ABC-001",
			quantity: 10,
			zone: "ShippingDock",
			status: "Available",
		};

		const result = dispatchItemHandler({ state, command: {} });

		expect(result.ok).toBe(true);
		if (result.ok) {
			expect(result.value).toEqual([
				{ type: "ItemDispatched", sku: "ABC-001" },
			]);
		}
	});

	test("dispatchItemHandler returns Err when item is not in ShippingDock", () => {
		const state: InventoryItemState = {
			sku: "ABC-001",
			quantity: 10,
			zone: "Storage",
			status: "Available",
		};

		const result = dispatchItemHandler({ state, command: {} });

		expect(result.ok).toBe(false);
		if (!result.ok) {
			expect(result.error).toEqual({
				type: "CannotShipBeforePicking",
			});
		}
	});
});

describe("End-to-end command execution", () => {
	test("create item, receive it, and load aggregate confirms correct state", async () => {
		const streamId = "item-E2E-001";
		const idempotencyKey = "test-create";

		// Open the stream
		const created = await createAggregate({
			store,
			streamId,
			events: [],
			idempotencyKey: `${idempotencyKey}-open`,
		});
		expect(created.ok).toBe(true);

		// Execute createItem
		const createResult = await createItemCommand.execute({
			store,
			streamId,
			command: { sku: "E2E-001", quantity: 5 },
			idempotencyKey: `${idempotencyKey}-create`,
		});
		expect(createResult.ok).toBe(true);

		// Execute storeItem
		const storeResult = await storeItemCommand.execute({
			store,
			streamId,
			command: {},
			idempotencyKey: `${idempotencyKey}-store`,
		});
		expect(storeResult.ok).toBe(true);

		// Load aggregate and verify state
		const loaded = await loadAggregate({
			store,
			streamId,
			aggregate: inventoryItemAggregate,
		});
		expect(loaded.ok).toBe(true);
		if (loaded.ok) {
			expect(loaded.value.state.sku).toBe("E2E-001");
			expect(loaded.value.state.quantity).toBe(5);
			expect(loaded.value.state.zone).toBe("Storage");
			expect(loaded.value.state.status).toBe("Available");
			expect(loaded.value.lastVersion).toBe(2);
		}
	});

	test("domain error prevents event append: ship before pick returns error and no events are appended", async () => {
		const streamId = "item-E2E-002";
		const idempotencyKey = "test-error";

		await createAggregate({
			store,
			streamId,
			events: [],
			idempotencyKey: `${idempotencyKey}-open`,
		});

		await createItemCommand.execute({
			store,
			streamId,
			command: { sku: "E2E-002", quantity: 3 },
			idempotencyKey: `${idempotencyKey}-create`,
		});

		// Try to ship before picking — should fail
		const shipResult = await shipItemCommand.execute({
			store,
			streamId,
			command: {},
			idempotencyKey: `${idempotencyKey}-ship`,
		});
		expect(shipResult.ok).toBe(false);
		if (!shipResult.ok) {
			expect(shipResult.error).toEqual({ type: "CannotShipBeforePicking" });
		}

		// Verify no events were appended — last version should still be 1 (only ItemCreated)
		const loaded = await loadAggregate({
			store,
			streamId,
			aggregate: inventoryItemAggregate,
		});
		expect(loaded.ok).toBe(true);
		if (loaded.ok) {
			expect(loaded.value.lastVersion).toBe(1);
			expect(loaded.value.state.zone).toBe("Receiving");
		}
	});

	test("full lifecycle: create → store → pick → ship → dispatch", async () => {
		const streamId = "item-E2E-003";
		const idem = "test-lifecycle";

		await createAggregate({
			store,
			streamId,
			events: [],
			idempotencyKey: `${idem}-open`,
		});

		await createItemCommand.execute({
			store,
			streamId,
			command: { sku: "E2E-003", quantity: 8 },
			idempotencyKey: `${idem}-create`,
		});

		await storeItemCommand.execute({
			store,
			streamId,
			command: {},
			idempotencyKey: `${idem}-store`,
		});

		await pickItemCommand.execute({
			store,
			streamId,
			command: {},
			idempotencyKey: `${idem}-pick`,
		});

		await shipItemCommand.execute({
			store,
			streamId,
			command: {},
			idempotencyKey: `${idem}-ship`,
		});

		await dispatchItemCommand.execute({
			store,
			streamId,
			command: {},
			idempotencyKey: `${idem}-dispatch`,
		});

		const loaded = await loadAggregate({
			store,
			streamId,
			aggregate: inventoryItemAggregate,
		});

		expect(loaded.ok).toBe(true);
		if (loaded.ok) {
			expect(loaded.value.state.zone).toBe("Dispatched");
			expect(loaded.value.state.status).toBe("Dispatched");
			expect(loaded.value.lastVersion).toBe(5);
		}
	});
});
