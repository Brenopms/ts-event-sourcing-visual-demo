import { createAggregate } from "@ts-event-sourcing/core";
import {
	createItemCommand,
	dispatchItemCommand,
	pickItemCommand,
	returnItemCommand,
	shipItemCommand,
	storeItemCommand,
} from "./domain/inventory-item";
import type { Zone } from "./domain/types";
import type { RenderItem } from "./render/warehouse-renderer";
import { store } from "./store/event-store";

type ScenarioContext = {
	setItems: React.Dispatch<React.SetStateAction<RenderItem[]>>;
	setSelectedSku: (sku: string | undefined) => void;
	setCurrentStep: (step: string) => void;
	setCommandError: (error: string | undefined) => void;
	refreshUI: () => Promise<void>;
};

const DELAY = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function createAndStore(
	ctx: ScenarioContext,
	sku: string,
	quantity: number,
) {
	const streamId = `item-${sku}`;
	const idem = crypto.randomUUID();

	await createAggregate({
		store,
		streamId,
		events: [],
		idempotencyKey: `${idem}-open`,
	});

	await createItemCommand.execute({
		store,
		streamId,
		command: { sku, quantity },
		idempotencyKey: `${idem}-create`,
	});

	ctx.setItems((prev) => [...prev, { sku, zone: "Receiving" as Zone }]);
}

export async function runHappyPath(ctx: ScenarioContext) {
	const sku = `HAPPY-${crypto.randomUUID().slice(0, 4)}`;
	const steps = [
		"Creating item...",
		"Storing...",
		"Picking...",
		"Shipping to dock...",
		"Dispatching...",
	];

	ctx.setCurrentStep(steps[0]);
	await createAndStore(ctx, sku, 5);
	await DELAY(400);

	ctx.setCurrentStep(steps[1]);
	await storeItemCommand.execute({
		store,
		streamId: `item-${sku}`,
		command: {},
		idempotencyKey: crypto.randomUUID(),
	});
	updateItemZone(ctx, sku, "Storage" as Zone);
	await DELAY(400);

	ctx.setCurrentStep(steps[2]);
	await pickItemCommand.execute({
		store,
		streamId: `item-${sku}`,
		command: {},
		idempotencyKey: crypto.randomUUID(),
	});
	updateItemZone(ctx, sku, "Picking" as Zone);
	await DELAY(400);

	ctx.setCurrentStep(steps[3]);
	await shipItemCommand.execute({
		store,
		streamId: `item-${sku}`,
		command: {},
		idempotencyKey: crypto.randomUUID(),
	});
	updateItemZone(ctx, sku, "ShippingDock" as Zone);
	await DELAY(400);

	ctx.setCurrentStep(steps[4]);
	await dispatchItemCommand.execute({
		store,
		streamId: `item-${sku}`,
		command: {},
		idempotencyKey: crypto.randomUUID(),
	});
	updateItemZone(ctx, sku, "Dispatched" as Zone);
	await DELAY(400);

	ctx.setSelectedSku(sku);
	await ctx.refreshUI();
	ctx.setCurrentStep("");
}

export async function runReturnScenario(ctx: ScenarioContext) {
	const sku = `RET-${crypto.randomUUID().slice(0, 4)}`;

	ctx.setCurrentStep("Creating item...");
	await createAndStore(ctx, sku, 10);
	await DELAY(400);

	ctx.setCurrentStep("Storing...");
	await storeItemCommand.execute({
		store,
		streamId: `item-${sku}`,
		command: {},
		idempotencyKey: crypto.randomUUID(),
	});
	updateItemZone(ctx, sku, "Storage" as Zone);
	await DELAY(400);

	ctx.setCurrentStep("Picking...");
	await pickItemCommand.execute({
		store,
		streamId: `item-${sku}`,
		command: {},
		idempotencyKey: crypto.randomUUID(),
	});
	updateItemZone(ctx, sku, "Picking" as Zone);
	await DELAY(400);

	ctx.setCurrentStep("Returning (damaged)...");
	await returnItemCommand.execute({
		store,
		streamId: `item-${sku}`,
		command: { reason: "Damaged in transit" },
		idempotencyKey: crypto.randomUUID(),
	});
	updateItemZone(ctx, sku, "Storage" as Zone);
	await DELAY(600);

	ctx.setCurrentStep("Re-storing...");
	await storeItemCommand.execute({
		store,
		streamId: `item-${sku}`,
		command: {},
		idempotencyKey: crypto.randomUUID(),
	});
	await DELAY(400);

	ctx.setCurrentStep("Picking again...");
	await pickItemCommand.execute({
		store,
		streamId: `item-${sku}`,
		command: {},
		idempotencyKey: crypto.randomUUID(),
	});
	updateItemZone(ctx, sku, "Picking" as Zone);
	await DELAY(400);

	ctx.setCurrentStep("Shipping to dock...");
	await shipItemCommand.execute({
		store,
		streamId: `item-${sku}`,
		command: {},
		idempotencyKey: crypto.randomUUID(),
	});
	updateItemZone(ctx, sku, "ShippingDock" as Zone);
	await DELAY(400);

	ctx.setCurrentStep("Dispatching...");
	await dispatchItemCommand.execute({
		store,
		streamId: `item-${sku}`,
		command: {},
		idempotencyKey: crypto.randomUUID(),
	});
	updateItemZone(ctx, sku, "Dispatched" as Zone);
	await DELAY(400);

	ctx.setSelectedSku(sku);
	await ctx.refreshUI();
	ctx.setCurrentStep("");
}

export async function runErrorDemo(ctx: ScenarioContext) {
	const sku = `ERR-${crypto.randomUUID().slice(0, 4)}`;

	ctx.setCurrentStep("Creating item...");
	await createAndStore(ctx, sku, 3);
	await DELAY(400);

	ctx.setCurrentStep("Attempting ship before pick...");
	const shipResult = await shipItemCommand.execute({
		store,
		streamId: `item-${sku}`,
		command: {},
		idempotencyKey: crypto.randomUUID(),
	});

	if (!shipResult.ok) {
		ctx.setCurrentStep("Error: Item must be picked before shipping");
		ctx.setCommandError("Item must be picked before shipping");
		await DELAY(1500);
		ctx.setCommandError(undefined);
	}

	ctx.setCurrentStep("Storing...");
	await storeItemCommand.execute({
		store,
		streamId: `item-${sku}`,
		command: {},
		idempotencyKey: crypto.randomUUID(),
	});
	updateItemZone(ctx, sku, "Storage" as Zone);
	await DELAY(400);

	ctx.setCurrentStep("Picking...");
	await pickItemCommand.execute({
		store,
		streamId: `item-${sku}`,
		command: {},
		idempotencyKey: crypto.randomUUID(),
	});
	updateItemZone(ctx, sku, "Picking" as Zone);
	await DELAY(400);

	ctx.setCurrentStep("Shipping to dock...");
	await shipItemCommand.execute({
		store,
		streamId: `item-${sku}`,
		command: {},
		idempotencyKey: crypto.randomUUID(),
	});
	updateItemZone(ctx, sku, "ShippingDock" as Zone);
	await DELAY(400);

	ctx.setCurrentStep("Dispatching...");
	await dispatchItemCommand.execute({
		store,
		streamId: `item-${sku}`,
		command: {},
		idempotencyKey: crypto.randomUUID(),
	});
	updateItemZone(ctx, sku, "Dispatched" as Zone);
	await DELAY(400);

	ctx.setSelectedSku(sku);
	await ctx.refreshUI();
	ctx.setCurrentStep("");
}

export async function runBulkActivity(ctx: ScenarioContext) {
	const skuA = `BULK-A`;
	const skuB = `BULK-B`;
	const skuC = `BULK-C`;

	ctx.setCurrentStep("Creating 3 items...");
	await Promise.all([
		createAndStore(ctx, skuA, 5),
		createAndStore(ctx, skuB, 3),
		createAndStore(ctx, skuC, 8),
	]);
	await DELAY(400);

	// A: store → pick → ship → dispatch (fast)
	ctx.setCurrentStep("A: storing...");
	await storeItemCommand.execute({
		store,
		streamId: `item-${skuA}`,
		command: {},
		idempotencyKey: crypto.randomUUID(),
	});
	updateItemZone(ctx, skuA, "Storage" as Zone);
	await DELAY(300);
	ctx.setCurrentStep("A: picking...");
	await pickItemCommand.execute({
		store,
		streamId: `item-${skuA}`,
		command: {},
		idempotencyKey: crypto.randomUUID(),
	});
	updateItemZone(ctx, skuA, "Picking" as Zone);
	await DELAY(300);
	ctx.setCurrentStep("A: shipping to dock...");
	await shipItemCommand.execute({
		store,
		streamId: `item-${skuA}`,
		command: {},
		idempotencyKey: crypto.randomUUID(),
	});
	updateItemZone(ctx, skuA, "ShippingDock" as Zone);
	await DELAY(300);
	ctx.setCurrentStep("A: dispatching...");
	await dispatchItemCommand.execute({
		store,
		streamId: `item-${skuA}`,
		command: {},
		idempotencyKey: crypto.randomUUID(),
	});
	updateItemZone(ctx, skuA, "Dispatched" as Zone);

	// B: store → pick → ship (medium)
	ctx.setCurrentStep("B: storing...");
	await storeItemCommand.execute({
		store,
		streamId: `item-${skuB}`,
		command: {},
		idempotencyKey: crypto.randomUUID(),
	});
	updateItemZone(ctx, skuB, "Storage" as Zone);
	await DELAY(300);
	ctx.setCurrentStep("B: picking...");
	await pickItemCommand.execute({
		store,
		streamId: `item-${skuB}`,
		command: {},
		idempotencyKey: crypto.randomUUID(),
	});
	updateItemZone(ctx, skuB, "Picking" as Zone);
	await DELAY(300);
	ctx.setCurrentStep("B: shipping to dock...");
	await shipItemCommand.execute({
		store,
		streamId: `item-${skuB}`,
		command: {},
		idempotencyKey: crypto.randomUUID(),
	});
	updateItemZone(ctx, skuB, "ShippingDock" as Zone);

	// C: store → pick (slow)
	ctx.setCurrentStep("C: storing...");
	await storeItemCommand.execute({
		store,
		streamId: `item-${skuC}`,
		command: {},
		idempotencyKey: crypto.randomUUID(),
	});
	updateItemZone(ctx, skuC, "Storage" as Zone);
	await DELAY(300);
	ctx.setCurrentStep("C: picking...");
	await pickItemCommand.execute({
		store,
		streamId: `item-${skuC}`,
		command: {},
		idempotencyKey: crypto.randomUUID(),
	});
	updateItemZone(ctx, skuC, "Picking" as Zone);

	ctx.setSelectedSku(skuA);
	await ctx.refreshUI();
	ctx.setCurrentStep("");
}

function updateItemZone(ctx: ScenarioContext, sku: string, zone: Zone) {
	ctx.setItems((prev) =>
		prev.map((item) => (item.sku === sku ? { ...item, zone } : item)),
	);
}
