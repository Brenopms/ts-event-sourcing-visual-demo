import type {
	Scenario,
	ScenarioContext,
	ScenarioType,
} from "./scenarios-interpreter";
import { runScenario } from "./scenarios-interpreter";
import { store } from "./store/event-store";

export { runBulkActivity, runErrorDemo, runHappyPath, runReturnScenario };

const happyPathScenario = (sku: string): Scenario => {
	return {
		name: "happy-path",
		type: "HAPPY",
		creates: [{ sku, quantity: 5 }],
		steps: [
			{
				sku,
				command: "Store",
				zone: "Storage",
				delay: 400,
				label: "Storing...",
			},
			{
				sku,
				command: "Pick",
				zone: "Picking",
				delay: 400,
				label: "Picking...",
			},
			{
				sku,
				command: "Ship",
				zone: "ShippingDock",
				delay: 400,
				label: "Shipping to dock...",
			},
			{
				sku,
				command: "Dispatch",
				zone: "Dispatched",
				delay: 400,
				label: "Dispatching...",
			},
		],
		finalSku: sku,
	};
};

const returnScenario = (sku: string): Scenario => {
	return {
		name: "return-scenario",
		type: "RETURN",
		creates: [{ sku, quantity: 10 }],
		steps: [
			{
				sku,
				command: "Store",
				zone: "Storage",
				delay: 400,
				label: "Storing...",
			},
			{
				sku,
				command: "Pick",
				zone: "Picking",
				delay: 400,
				label: "Picking...",
			},
			{
				sku,
				command: "Return",
				zone: "Storage",
				delay: 600,
				label: "Returning (damaged)...",
			},
			{
				sku,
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
};

const errorDemoScenario = (sku: string): Scenario => {
	return {
		name: "error-demo",
		type: "ERROR",
		creates: [{ sku, quantity: 3 }],
		steps: [
			{
				sku,
				command: "Ship",
				zone: "Picking",
				delay: 1500,
				label: "Attempting ship before pick...",
				expectError: "Item must be picked before shipping",
			},
			{
				sku,
				command: "Store",
				zone: "Storage",
				delay: 400,
				label: "Storing...",
			},
			{
				sku,
				command: "Pick",
				zone: "Picking",
				delay: 400,
				label: "Picking...",
			},
			{
				sku,
				command: "Ship",
				zone: "ShippingDock",
				delay: 400,
				label: "Shipping to dock...",
			},
			{
				sku,
				command: "Dispatch",
				zone: "Dispatched",
				delay: 400,
				label: "Dispatching...",
			},
		],
		finalSku: sku,
	};
};

const bulkActivityScenario = (sku: [string, string, string]): Scenario => {
	return {
		name: "bulk-activity",
		type: "BULK",
		creates: [
			{ sku: sku[0], quantity: 5 },
			{ sku: sku[1], quantity: 3 },
			{ sku: sku[2], quantity: 8 },
		],
		steps: [
			{
				sku: sku[0],
				command: "Store",
				zone: "Storage",
				delay: 300,
				label: "A: storing...",
			},
			{
				sku: sku[0],
				command: "Pick",
				zone: "Picking",
				delay: 300,
				label: "A: picking...",
			},
			{
				sku: sku[0],
				command: "Ship",
				zone: "ShippingDock",
				delay: 300,
				label: "A: shipping to dock...",
			},
			{
				sku: sku[0],
				command: "Dispatch",
				zone: "Dispatched",
				delay: 300,
				label: "A: dispatching...",
			},
			{
				sku: sku[1],
				command: "Store",
				zone: "Storage",
				delay: 300,
				label: "B: storing...",
			},
			{
				sku: sku[1],
				command: "Pick",
				zone: "Picking",
				delay: 300,
				label: "B: picking...",
			},
			{
				sku: sku[1],
				command: "Ship",
				zone: "ShippingDock",
				delay: 300,
				label: "B: shipping to dock...",
			},
			{
				sku: sku[2],
				command: "Store",
				zone: "Storage",
				delay: 300,
				label: "C: storing...",
			},
			{
				sku: sku[2],
				command: "Pick",
				zone: "Picking",
				delay: 300,
				label: "C: picking...",
			},
		],
		finalSku: sku[0],
	};
};

const getRandomSkuId = (): string => {
	return (Math.random() + 1).toString(36).substring(2, 6);
};

const getSku = (scenarioType: ScenarioType) => {
	const id = getRandomSkuId();
	return `${scenarioType}-${id}`;
};

async function runHappyPath(ctx: ScenarioContext) {
	await runScenario(store, ctx, happyPathScenario(getSku("HAPPY")));
}

async function runReturnScenario(ctx: ScenarioContext) {
	await runScenario(store, ctx, returnScenario(getSku("RETURN")));
}

async function runErrorDemo(ctx: ScenarioContext) {
	await runScenario(store, ctx, errorDemoScenario(getSku("ERROR")));
}

async function runBulkActivity(ctx: ScenarioContext) {
	await runScenario(
		store,
		ctx,
		bulkActivityScenario([getSku("BULK"), getSku("BULK"), getSku("BULK")]),
	);
}
