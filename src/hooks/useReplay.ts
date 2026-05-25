import {
	type InMemoryEventStore,
	project,
	rebuildAggregate,
} from "@ts-event-sourcing/core";
import { useCallback, useEffect, useState } from "react";
import { inventoryItemAggregate } from "../domain/inventory-item";
import { itemLifecycleProjection } from "../domain/projection";
import type {
	InventoryItem,
	InventoryItemEvent,
	ItemLifecycle,
	Zone,
} from "../domain/types";

export function useReplay(
	store: InMemoryEventStore<InventoryItemEvent>,
	items: InventoryItem[],
	selectedItem: InventoryItem | null,
) {
	const [replayVersion, setReplayVersion] = useState<number | null>(null);
	const [replayItems, setReplayItems] = useState<InventoryItem[] | null>(null);
	const [replayLifecycle, setReplayLifecycle] = useState<ItemLifecycle | null>(
		null,
	);

	const jumpToVersion = useCallback(
		async (version: number) => {
			if (!selectedItem) return;
			setReplayVersion(version);

			const streamId = `item-${selectedItem.sku}`;

			if (version === 0) {
				setReplayItems(
					items.map((i) =>
						i.sku === selectedItem.sku
							? { ...i, zone: "Receiving" as Zone }
							: i,
					),
				);
				setReplayLifecycle(null);
				return;
			}

			const streamState = await store.load({ streamId, toVersion: version });
			if (!streamState.ok || streamState.value.type === "empty") return;

			const state = rebuildAggregate({
				aggregate: inventoryItemAggregate,
				stream: streamState.value,
			});

			const projResult = await project({
				store,
				streamId,
				projection: itemLifecycleProjection,
				options: { toVersion: version },
			});
			if (projResult.ok) {
				setReplayLifecycle(projResult.value.state);
			}

			const latestState = await store.load({ streamId });
			if (!latestState.ok || latestState.value.type === "empty") return;

			if (version >= latestState.value.lastVersion) {
				setReplayItems(null);
				setReplayLifecycle(null);
				return;
			}

			setReplayItems(
				items.map((i) =>
					i.sku === selectedItem.sku
						? { sku: i.sku, zone: state.zone as Zone }
						: i,
				),
			);
		},
		[selectedItem, items, store],
	);

	// Reset replay when selected item changes
	useEffect(() => {
		setReplayVersion(null);
		setReplayItems(null);
		setReplayLifecycle(null);
	}, [selectedItem?.sku]);

	const reset = useCallback(() => {
		setReplayVersion(null);
		setReplayItems(null);
		setReplayLifecycle(null);
	}, []);

	return {
		replayVersion,
		replayItems,
		replayLifecycle,
		jumpToVersion,
		reset,
	} as const;
}
