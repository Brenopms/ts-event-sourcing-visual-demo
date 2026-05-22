import { describe, expect, test } from "vitest";
import { itemLifecycleProjection } from "./projection";
import type { InventoryItemEvent, ItemLifecycle } from "./types";

function fold(events: InventoryItemEvent[]): ItemLifecycle {
	return events.reduce(
		(state, event) => itemLifecycleProjection.fold(state, event),
		itemLifecycleProjection.initialState,
	);
}

describe("ItemLifecycle projection", () => {
	test("tracks zone history through full lifecycle", () => {
		const events: InventoryItemEvent[] = [
			{ type: "ItemCreated", sku: "PROJ-001", quantity: 5 },
			{ type: "ItemReceived", sku: "PROJ-001", quantity: 5 },
			{ type: "ItemStored", sku: "PROJ-001", zone: "Storage" },
			{ type: "ItemPicked", sku: "PROJ-001" },
		];

		const state = fold(events);

		expect(state.sku).toBe("PROJ-001");
		expect(state.currentZone).toBe("Picking");
		expect(state.zoneHistory).toHaveLength(4);
		expect(state.zoneHistory.map((z) => z.zone)).toEqual([
			"Receiving",
			"Receiving",
			"Storage",
			"Picking",
		]);
	});

	test("tracks return count when item is returned", () => {
		const events: InventoryItemEvent[] = [
			{ type: "ItemCreated", sku: "PROJ-002", quantity: 10 },
			{ type: "ItemReceived", sku: "PROJ-002", quantity: 10 },
			{ type: "ItemStored", sku: "PROJ-002", zone: "Storage" },
			{ type: "ItemPicked", sku: "PROJ-002" },
			{ type: "ItemReturned", sku: "PROJ-002", reason: "Damaged" },
		];

		const state = fold(events);

		expect(state.returnCount).toBe(1);
		expect(state.currentZone).toBe("Storage");
	});

	test("initial state has empty history and zero returns", () => {
		const state = fold([]);

		expect(state.sku).toBe("");
		expect(state.currentZone).toBe("Receiving");
		expect(state.zoneHistory).toHaveLength(0);
		expect(state.returnCount).toBe(0);
		expect(state.totalTime).toBe(0);
	});
});
