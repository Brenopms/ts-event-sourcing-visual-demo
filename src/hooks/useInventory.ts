import {
	createAggregate,
	type InMemoryEventStore,
	loadAggregate,
	project,
} from "@ts-event-sourcing/core";
import { useCallback, useEffect, useState } from "react";
import type { EventLogEntry } from "../components/EventLog";
import {
	createItemCommand,
	dispatchItemCommand,
	inventoryItemAggregate,
	pickItemCommand,
	returnItemCommand,
	shipItemCommand,
	storeItemCommand,
} from "../domain/inventory-item";
import { itemLifecycleProjection } from "../domain/projection";
import type {
	InventoryItem,
	InventoryItemEvent,
	ItemLifecycle,
	Zone,
} from "../domain/types";

type CommandResult =
	| { ok: true; fromZone: Zone; toZone: Zone }
	| { ok: false; error: string };

type CreateResult = { ok: true } | { ok: false; error: string };

export function useInventory(store: InMemoryEventStore<InventoryItemEvent>) {
	const [items, setItems] = useState<InventoryItem[]>([]);
	const [_selectedSku, setSelectedSku] = useState<string>();
	const [lastVersion, setLastVersion] = useState<number | null>(null);
	const [eventLog, setEventLog] = useState<EventLogEntry[] | null>(null);
	const [lifecycle, setLifecycle] = useState<ItemLifecycle | null>(null);

	const selectedItem = items.find((i) => i.sku === _selectedSku) ?? null;

	const loadItemEvents = useCallback(async () => {
		if (!_selectedSku) {
			setLastVersion(null);
			setEventLog(null);
			setLifecycle(null);
			return;
		}
		const streamId = `item-${_selectedSku}`;
		const streamState = await store.load({ streamId });
		if (streamState.ok && streamState.value.type !== "empty") {
			setLastVersion(streamState.value.lastVersion);
			const entries: EventLogEntry[] = streamState.value.events.map(
				(event, i) => ({
					eventNumber: i + 1,
					type: (event as { type: string }).type,
					payload: JSON.stringify(event, (_k, v) =>
						typeof v === "bigint" ? v.toString() : v,
					)
						.replace(/[{}"]/g, "")
						.replace(/,/g, " "),
					version: (event as unknown as { version: number }).version,
					streamId,
					idempotencyKey: "…",
				}),
			);
			setEventLog(entries);

			const projResult = await project({
				store,
				streamId,
				projection: itemLifecycleProjection,
			});
			if (projResult.ok) {
				setLifecycle(projResult.value.state);
			}
		}
	}, [_selectedSku, store]);

	useEffect(() => {
		loadItemEvents();
	}, [loadItemEvents]);

	const createItem = useCallback(
		async (sku: string, quantity: number): Promise<CreateResult> => {
			const streamId = `item-${sku}`;
			const idempotencyKey = crypto.randomUUID();

			const created = await createAggregate({
				store,
				streamId,
				events: [],
				idempotencyKey: `${idempotencyKey}-open`,
			});

			if (!created.ok) {
				return { ok: false, error: "Item already exists" };
			}

			const result = await createItemCommand.execute({
				store,
				streamId,
				command: { sku, quantity },
				idempotencyKey: `${idempotencyKey}-create`,
			});

			if (!result.ok) {
				return { ok: false, error: "Failed to create item" };
			}

			const loaded = await loadAggregate({
				store,
				streamId,
				aggregate: inventoryItemAggregate,
			});

			if (!loaded.ok) {
				return { ok: false, error: "Failed to load item" };
			}

			setItems((prev) => [
				...prev,
				{ sku: loaded.value.state.sku, zone: loaded.value.state.zone as Zone },
			]);

			return { ok: true };
		},
		[store],
	);

	const executeCommand = useCallback(
		async (command: string): Promise<CommandResult> => {
			if (!selectedItem) {
				return { ok: false, error: "No item selected" };
			}

			const streamId = `item-${selectedItem.sku}`;
			const idempotencyKey = crypto.randomUUID();

			const commandMap: Record<string, { execute: Function }> = {
				Store: storeItemCommand,
				Pick: pickItemCommand,
				Ship: shipItemCommand,
				Dispatch: dispatchItemCommand,
				Return: returnItemCommand,
			};

			const cmd = commandMap[command];
			if (!cmd) {
				return { ok: false, error: `Unknown command: ${command}` };
			}

			const fromZone = selectedItem.zone;
			const toZone = getTargetZone(command);

			const result = await cmd.execute({
				store,
				streamId,
				command: command === "Return" ? { reason: "Requested" } : {},
				idempotencyKey,
			});

			if (!result.ok) {
				const errorMap: Record<string, string> = {
					AlreadyDispatched: "Item has already been dispatched",
					CannotShipBeforePicking: "Item must be picked before shipping",
					CannotPickFromWrongZone: `Item is in ${fromZone}, not Storage`,
					CannotReturnFromWrongZone: `Item is in ${fromZone}. Can only return from Picking`,
					AlreadyShipped: "Item is already at the shipping dock",
				};
				const domainError = result.error as { type: string };
				return {
					ok: false,
					error: errorMap[domainError.type] || "Unknown error",
				};
			}

			setItems((prev) =>
				prev.map((item) =>
					item.sku === selectedItem.sku ? { ...item, zone: toZone } : item,
				),
			);

			loadItemEvents();

			return { ok: true, fromZone, toZone };
		},
		[selectedItem, store, loadItemEvents],
	);

	return {
		items,
		setItems,
		selectedSku: _selectedSku,
		selectedItem,
		selectItem: setSelectedSku,
		lastVersion,
		eventLog,
		lifecycle,
		executeCommand,
		createItem,
		refreshUI: loadItemEvents,
	} as const;
}

function getTargetZone(command: string): Zone {
	switch (command) {
		case "Store":
		case "Return":
			return "Storage";
		case "Pick":
			return "Picking";
		case "Ship":
			return "ShippingDock";
		case "Dispatch":
			return "Dispatched";
		default:
			return "Receiving";
	}
}
