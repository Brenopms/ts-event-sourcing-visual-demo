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
import type {
	InventoryItem,
	InventoryItemEvent,
	ReturnItemCommand,
	Zone,
} from "./domain/types";

export type ScenarioStep = {
	sku: string;
	command: string;
	zone: Zone;
	delay: number;
	label: string;
	expectError?: string;
};

export type ScenarioType = "HAPPY" | "RETURN" | "ERROR" | "BULK";

export type Scenario = {
	name: string;
	type: ScenarioType;
	creates: { sku: string; quantity: number }[];
	steps: ScenarioStep[];
	finalSku?: string;
};

export type ScenarioContext = {
	addItem: (item: InventoryItem) => void;
	updateItemZone: (sku: string, zone: Zone) => void;
	selectItem: (sku: string | undefined) => void;
	showStep: (step: string) => void;
	showError: (error: string | undefined) => void;
	refresh: () => Promise<void>;
};

const COMMAND_MAP = {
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

	ctx.addItem({ sku, zone: "Receiving" });
}

function updateItemZone(ctx: ScenarioContext, sku: string, zone: Zone) {
	ctx.updateItemZone(sku, zone);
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
		ctx.showStep(step.label);

		if (step.expectError !== undefined) {
			const streamId = `item-${step.sku}`;
			const cmd = COMMAND_MAP[step.command as keyof typeof COMMAND_MAP];
			if (!cmd) continue;

			const result = await cmd.execute({
				store,
				streamId,
				command: { reason: "Requested" } as ReturnItemCommand,
				idempotencyKey: crypto.randomUUID(),
			});

			if (!result.ok) {
				ctx.showStep(`Error: ${step.expectError}`);
				ctx.showError(step.expectError);
				const errorDelay = Math.max(step.delay, 500);
				await DELAY(errorDelay);
				ctx.showError(undefined);
				continue;
			}
		} else {
			const streamId = `item-${step.sku}`;
			const cmd = COMMAND_MAP[step.command as keyof typeof COMMAND_MAP];
			if (!cmd) continue;

			await cmd.execute({
				store,
				streamId,
				command: { reason: "Requested" } as ReturnItemCommand,
				idempotencyKey: crypto.randomUUID(),
			});
		}

		updateItemZone(ctx, step.sku, step.zone);
		await DELAY(step.delay);
	}

	if (scenario.finalSku) {
		ctx.selectItem(scenario.finalSku);
		await ctx.refresh();
	}

	ctx.showStep("");
}
