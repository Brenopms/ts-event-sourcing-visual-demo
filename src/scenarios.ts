import type { Scenario, ScenarioContext } from "./scenarios-interpreter";
import { runScenario } from "./scenarios-interpreter";
import { store } from "./store/event-store";

export { runBulkActivity, runErrorDemo, runHappyPath, runReturnScenario };

const happyPathScenario: Scenario = {
	name: "happy-path",
	creates: [{ sku: "HAPPY-01", quantity: 5 }],
	steps: [
		{
			sku: "HAPPY-01",
			command: "Store",
			zone: "Storage",
			delay: 400,
			label: "Storing...",
		},
		{
			sku: "HAPPY-01",
			command: "Pick",
			zone: "Picking",
			delay: 400,
			label: "Picking...",
		},
		{
			sku: "HAPPY-01",
			command: "Ship",
			zone: "ShippingDock",
			delay: 400,
			label: "Shipping to dock...",
		},
		{
			sku: "HAPPY-01",
			command: "Dispatch",
			zone: "Dispatched",
			delay: 400,
			label: "Dispatching...",
		},
	],
	finalSku: "HAPPY-01",
};

const returnScenario: Scenario = {
	name: "return-scenario",
	creates: [{ sku: "RET-01", quantity: 10 }],
	steps: [
		{
			sku: "RET-01",
			command: "Store",
			zone: "Storage",
			delay: 400,
			label: "Storing...",
		},
		{
			sku: "RET-01",
			command: "Pick",
			zone: "Picking",
			delay: 400,
			label: "Picking...",
		},
		{
			sku: "RET-01",
			command: "Return",
			zone: "Storage",
			delay: 600,
			label: "Returning (damaged)...",
		},
		{
			sku: "RET-01",
			command: "Store",
			zone: "Storage",
			delay: 400,
			label: "Re-storing...",
		},
		{
			sku: "RET-01",
			command: "Pick",
			zone: "Picking",
			delay: 400,
			label: "Picking again...",
		},
		{
			sku: "RET-01",
			command: "Ship",
			zone: "ShippingDock",
			delay: 400,
			label: "Shipping to dock...",
		},
		{
			sku: "RET-01",
			command: "Dispatch",
			zone: "Dispatched",
			delay: 400,
			label: "Dispatching...",
		},
	],
	finalSku: "RET-01",
};

const errorDemoScenario: Scenario = {
	name: "error-demo",
	creates: [{ sku: "ERR-01", quantity: 3 }],
	steps: [
		{
			sku: "ERR-01",
			command: "Ship",
			zone: "Picking",
			delay: 1500,
			label: "Attempting ship before pick...",
			expectError: "Item must be picked before shipping",
		},
		{
			sku: "ERR-01",
			command: "Store",
			zone: "Storage",
			delay: 400,
			label: "Storing...",
		},
		{
			sku: "ERR-01",
			command: "Pick",
			zone: "Picking",
			delay: 400,
			label: "Picking...",
		},
		{
			sku: "ERR-01",
			command: "Ship",
			zone: "ShippingDock",
			delay: 400,
			label: "Shipping to dock...",
		},
		{
			sku: "ERR-01",
			command: "Dispatch",
			zone: "Dispatched",
			delay: 400,
			label: "Dispatching...",
		},
	],
	finalSku: "ERR-01",
};

const bulkActivityScenario: Scenario = {
	name: "bulk-activity",
	creates: [
		{ sku: "BULK-A", quantity: 5 },
		{ sku: "BULK-B", quantity: 3 },
		{ sku: "BULK-C", quantity: 8 },
	],
	steps: [
		{
			sku: "BULK-A",
			command: "Store",
			zone: "Storage",
			delay: 300,
			label: "A: storing...",
		},
		{
			sku: "BULK-A",
			command: "Pick",
			zone: "Picking",
			delay: 300,
			label: "A: picking...",
		},
		{
			sku: "BULK-A",
			command: "Ship",
			zone: "ShippingDock",
			delay: 300,
			label: "A: shipping to dock...",
		},
		{
			sku: "BULK-A",
			command: "Dispatch",
			zone: "Dispatched",
			delay: 300,
			label: "A: dispatching...",
		},
		{
			sku: "BULK-B",
			command: "Store",
			zone: "Storage",
			delay: 300,
			label: "B: storing...",
		},
		{
			sku: "BULK-B",
			command: "Pick",
			zone: "Picking",
			delay: 300,
			label: "B: picking...",
		},
		{
			sku: "BULK-B",
			command: "Ship",
			zone: "ShippingDock",
			delay: 300,
			label: "B: shipping to dock...",
		},
		{
			sku: "BULK-C",
			command: "Store",
			zone: "Storage",
			delay: 300,
			label: "C: storing...",
		},
		{
			sku: "BULK-C",
			command: "Pick",
			zone: "Picking",
			delay: 300,
			label: "C: picking...",
		},
	],
	finalSku: "BULK-A",
};

async function runHappyPath(ctx: ScenarioContext) {
	await runScenario(store, ctx, happyPathScenario);
}

async function runReturnScenario(ctx: ScenarioContext) {
	await runScenario(store, ctx, returnScenario);
}

async function runErrorDemo(ctx: ScenarioContext) {
	await runScenario(store, ctx, errorDemoScenario);
}

async function runBulkActivity(ctx: ScenarioContext) {
	await runScenario(store, ctx, bulkActivityScenario);
}
