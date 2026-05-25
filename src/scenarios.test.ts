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
		setItems: vi.fn((updater) => {
			const result = typeof updater === "function" ? updater(items) : updater;
			items.length = 0;
			items.push(...result);
		}),
		setSelectedSku: vi.fn(),
		setCurrentStep: vi.fn(),
		setCommandError: vi.fn(),
		refreshUI: vi.fn(async () => {}),
	};
}

const happyPath: Scenario = {
	name: "happy-path",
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

		expect(c.setCurrentStep).toHaveBeenCalledWith("Storing");
		expect(c.setCurrentStep).toHaveBeenCalledWith("Picking");
		expect(c.setCurrentStep).toHaveBeenCalledWith("Shipping");
		expect(c.setCurrentStep).toHaveBeenCalledWith("Dispatching");
		expect(c.setSelectedSku).toHaveBeenCalledWith("TEST-01");
		expect(c.refreshUI).toHaveBeenCalled();
	});

	test("creates items in parallel before running steps", async () => {
		const s = store();
		const c = ctx();
		const scenario: Scenario = {
			name: "bulk",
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
		expect(c.setItems).toHaveBeenCalled();
	});

	test("error-expected step shows error and continues", async () => {
		const s = store();
		const c = ctx();
		const scenario: Scenario = {
			name: "error-demo",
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

		expect(c.setCommandError).toHaveBeenCalledWith(
			expect.stringContaining("must be picked"),
		);
		expect(c.setCommandError).toHaveBeenCalledWith(undefined);
		expect(c.setCurrentStep).toHaveBeenCalledWith("Storing");
	});
});
