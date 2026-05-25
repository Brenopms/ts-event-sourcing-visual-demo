import type { InMemoryEventStore } from "@ts-event-sourcing/core";
import { createAggregate } from "@ts-event-sourcing/core";
import {
	createItemCommand,
	dispatchItemCommand,
	pickItemCommand,
	returnItemCommand,
	shipItemCommand,
	storeItemCommand,
} from "./domain/inventory-item";
import type { InventoryItem, InventoryItemEvent, Zone } from "./domain/types";

export type ScenarioStep = {
	sku: string;
	command: string;
	zone: Zone;
	delay: number;
	label: string;
	expectError?: string;
};

export type Scenario = {
	name: string;
	creates: { sku: string; quantity: number }[];
	steps: ScenarioStep[];
	finalSku?: string;
};

export type ScenarioContext = {
	setItems: React.Dispatch<React.SetStateAction<InventoryItem[]>>;
	setSelectedSku: (sku: string | undefined) => void;
	setCurrentStep: (step: string) => void;
	setCommandError: (error: string | undefined) => void;
	refreshUI: () => Promise<void>;
};

const COMMAND_MAP: Record<string, { execute: Function }> = {
	Store: storeItemCommand,
	Pick: pickItemCommand,
	Ship: shipItemCommand,
	Dispatch: dispatchItemCommand,
	Return: returnItemCommand,
};

const DELAY = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function createAndStore(
	store: InMemoryEventStore<InventoryItemEvent>,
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

function updateItemZone(ctx: ScenarioContext, sku: string, zone: Zone) {
	ctx.setItems((prev) =>
		prev.map((item) => (item.sku === sku ? { ...item, zone } : item)),
	);
}

export async function runScenario(
	store: InMemoryEventStore<InventoryItemEvent>,
	ctx: ScenarioContext,
	scenario: Scenario,
) {
	// Create all items in parallel
	await Promise.all(
		scenario.creates.map((c) => createAndStore(store, ctx, c.sku, c.quantity)),
	);

	// Execute steps sequentially
	for (const step of scenario.steps) {
		ctx.setCurrentStep(step.label);

		if (step.expectError !== undefined) {
			const streamId = `item-${step.sku}`;
			const cmd = COMMAND_MAP[step.command];
			if (!cmd) continue;

			const result = await cmd.execute({
				store,
				streamId,
				command: step.command === "Return" ? { reason: "Requested" } : {},
				idempotencyKey: crypto.randomUUID(),
			});

			if (!result.ok) {
				ctx.setCurrentStep(`Error: ${step.expectError}`);
				ctx.setCommandError(step.expectError);
				const errorDelay = Math.max(step.delay, 500);
				await DELAY(errorDelay);
				ctx.setCommandError(undefined);
				continue;
			}
		} else {
			const streamId = `item-${step.sku}`;
			const cmd = COMMAND_MAP[step.command];
			if (!cmd) continue;

			await cmd.execute({
				store,
				streamId,
				command: step.command === "Return" ? { reason: "Requested" } : {},
				idempotencyKey: crypto.randomUUID(),
			});
		}

		updateItemZone(ctx, step.sku, step.zone);
		await DELAY(step.delay);
	}

	if (scenario.finalSku) {
		ctx.setSelectedSku(scenario.finalSku);
		await ctx.refreshUI();
	}

	ctx.setCurrentStep("");
}
