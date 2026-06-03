import { InMemoryEventStore } from "@ts-event-sourcing/core";
import { describe, expect, test, vi } from "vitest";
import type { InventoryItem, InventoryItemEvent } from "./domain/types";
import type { Scenario, ScenarioContext } from "./scenarios-interpreter";
import { runScenario } from "./scenarios-interpreter";

function store() {
	return new InMemoryEventStore<InventoryItemEvent>();
}

function ctx(): ScenarioContext {
	const items: InventoryItem[] = [];
	return {
		addItem: vi.fn((item: InventoryItem) => {
			items.push(item);
		}),
		updateItemZone: vi.fn((sku: string, zone: string) => {
			const idx = items.findIndex((i) => i.sku === sku);
			if (idx >= 0) items[idx] = { ...items[idx], zone } as InventoryItem;
		}),
		selectItem: vi.fn(),
		showStep: vi.fn(),
		showError: vi.fn(),
		refresh: vi.fn(async () => {}),
	};
}

const happyPath: Scenario = {
	name: "happy-path",
	type: "HAPPY",
	creates: [{ sku: "TEST-01", quantity: 5 }],
	steps: [
		{
			sku: "TEST-01",
			command: "Store",
			zone: "Storage",
			delay: 0,
			label: "Storing",
		},
		{
			sku: "TEST-01",
			command: "Pick",
			zone: "Picking",
			delay: 0,
			label: "Picking",
		},
		{
			sku: "TEST-01",
			command: "Ship",
			zone: "ShippingDock",
			delay: 0,
			label: "Shipping",
		},
		{
			sku: "TEST-01",
			command: "Dispatch",
			zone: "Dispatched",
			delay: 0,
			label: "Dispatching",
		},
	],
	finalSku: "TEST-01",
};

describe("runScenario", () => {
	test("executes all steps in sequence and selects final SKU", async () => {
		const s = store();
		const c = ctx();

		await runScenario(s, c, happyPath);

		expect(c.showStep).toHaveBeenCalledWith("Storing");
		expect(c.showStep).toHaveBeenCalledWith("Picking");
		expect(c.showStep).toHaveBeenCalledWith("Shipping");
		expect(c.showStep).toHaveBeenCalledWith("Dispatching");
		expect(c.selectItem).toHaveBeenCalledWith("TEST-01");
		expect(c.refresh).toHaveBeenCalled();
	});

	test("creates items in parallel before running steps", async () => {
		const s = store();
		const c = ctx();
		const scenario: Scenario = {
			name: "bulk",
			type: "BULK",
			creates: [
				{ sku: "A", quantity: 1 },
				{ sku: "B", quantity: 1 },
			],
			steps: [],
		};

		await runScenario(s, c, scenario);

		const streamA = await s.load({ streamId: "item-A" });
		const streamB = await s.load({ streamId: "item-B" });
		expect(streamA.ok).toBe(true);
		expect(streamB.ok).toBe(true);
		expect(c.addItem).toHaveBeenCalled();
	});

	test("error-expected step shows error and continues", async () => {
		const s = store();
		const c = ctx();
		const scenario: Scenario = {
			name: "error-demo",
			type: "ERROR",
			creates: [{ sku: "ERR-01", quantity: 3 }],
			steps: [
				{
					sku: "ERR-01",
					command: "Ship",
					zone: "Picking",
					delay: 0,
					label: "Attempting ship before pick",
					expectError: "must be picked",
				},
				{
					sku: "ERR-01",
					command: "Store",
					zone: "Storage",
					delay: 0,
					label: "Storing",
				},
			],
		};

		await runScenario(s, c, scenario);

		expect(c.showError).toHaveBeenCalledWith(
			expect.stringContaining("must be picked"),
		);
		expect(c.showError).toHaveBeenCalledWith(undefined);
		expect(c.showStep).toHaveBeenCalledWith("Storing");
	});
});
