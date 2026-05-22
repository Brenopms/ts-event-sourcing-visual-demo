import {
	createAggregate,
	loadAggregate,
	rebuildAggregate,
} from "@ts-event-sourcing/core";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CommandForm } from "./components/CommandForm";
import { CreateItemDialog } from "./components/CreateItemDialog";
import { ItemSidebar } from "./components/ItemSidebar";
import { TimelineBar } from "./components/TimelineBar";
import { WarehouseCanvas } from "./components/WarehouseCanvas";
import {
	createItemCommand,
	dispatchItemCommand,
	inventoryItemAggregate,
	pickItemCommand,
	returnItemCommand,
	shipItemCommand,
	storeItemCommand,
} from "./domain/inventory-item";
import type { Zone } from "./domain/types";
import type { RenderItem } from "./render/warehouse-renderer";
import { store } from "./store/event-store";

function App() {
	const [items, setItems] = useState<RenderItem[]>([]);
	const [dialogOpen, setDialogOpen] = useState(false);
	const [dialogError, setDialogError] = useState<string>();
	const [_selectedSku, setSelectedSku] = useState<string>();
	const [commandError, setCommandError] = useState<string>();
	const [replayVersion, setReplayVersion] = useState<number | null>(null);
	const [replayItems, setReplayItems] = useState<RenderItem[] | null>(null);

	const itemsRef = useRef(items);
	itemsRef.current = items;

	const selectedItem = items.find((i) => i.sku === _selectedSku) ?? null;

	// Compute canvas items: use replayItems when scrubbing history, otherwise live items
	const canvasItems = useMemo(() => {
		if (replayItems !== null) return replayItems;
		return items;
	}, [items, replayItems]);

	// When selected item changes, reset replay
	useEffect(() => {
		setReplayVersion(null);
		setReplayItems(null);
	}, [_selectedSku]);

	// When replayVersion changes, load historical state
	const handleReplay = useCallback(
		async (version: number) => {
			if (!selectedItem) return;
			setReplayVersion(version);

			const streamId = `item-${selectedItem.sku}`;

			if (version === 0) {
				setReplayItems(
					items.map((item) =>
						item.sku === selectedItem.sku
							? { ...item, zone: "Receiving" as Zone, animation: undefined }
							: item,
					),
				);
				return;
			}

			const streamState = await store.load({ streamId, toVersion: version });

			if (!streamState.ok || streamState.value.type === "empty") return;

			const state = rebuildAggregate({
				aggregate: inventoryItemAggregate,
				stream: streamState.value,
			});

			const latestState = await store.load({ streamId });
			if (!latestState.ok || latestState.value.type === "empty") return;

			const lastVersion = latestState.value.lastVersion;

			if (version >= lastVersion) {
				setReplayItems(null);
				return;
			}

			setReplayItems(
				items.map((item) =>
					item.sku === selectedItem.sku
						? {
								sku: item.sku,
								zone: state.zone as Zone,
								animation: undefined,
							}
						: item,
				),
			);
		},
		[selectedItem, items],
	);

	// Animation tick — advance progress for animating items
	useEffect(() => {
		let rafId: number;

		const tick = () => {
			setItems((prev) => {
				let changed = false;
				const next = prev.map((item) => {
					if (!item.animation) return item;
					const newProgress = item.animation.progress + 0.02;
					if (newProgress >= 1) {
						changed = true;
						return { ...item, animation: undefined };
					}
					changed = true;
					return {
						...item,
						animation: { ...item.animation, progress: newProgress },
					};
				});
				return changed ? next : prev;
			});
			rafId = requestAnimationFrame(tick);
		};

		rafId = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(rafId);
	}, []);

	const handleCreateItem = useCallback(
		async (sku: string, quantity: number) => {
			setDialogError(undefined);
			const streamId = `item-${sku}`;
			const idempotencyKey = crypto.randomUUID();

			const created = await createAggregate({
				store,
				streamId,
				events: [],
				idempotencyKey: `${idempotencyKey}-open`,
			});

			if (!created.ok) {
				setDialogError("Item already exists");
				return;
			}

			const result = await createItemCommand.execute({
				store,
				streamId,
				command: { sku, quantity },
				idempotencyKey: `${idempotencyKey}-create`,
			});

			if (!result.ok) {
				setDialogError("Failed to create item");
				return;
			}

			const loaded = await loadAggregate({
				store,
				streamId,
				aggregate: inventoryItemAggregate,
			});

			if (!loaded.ok) {
				setDialogError("Failed to load item");
				return;
			}

			setItems((prev) => [
				...prev,
				{
					sku: loaded.value.state.sku,
					zone: loaded.value.state.zone as Zone,
				},
			]);
			setDialogOpen(false);
			setDialogError(undefined);
		},
		[],
	);

	const handleExecuteCommand = useCallback(
		async (command: string) => {
			if (!selectedItem) return;
			setCommandError(undefined);
			setReplayVersion(null);
			setReplayItems(null);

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
			if (!cmd) return;

			const fromZone = selectedItem.zone as Zone;
			const toZone = getTargetZone(command, fromZone);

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
				setCommandError(errorMap[domainError.type] || "Unknown error");
				return;
			}

			setItems((prev) =>
				prev.map((item) =>
					item.sku === selectedItem.sku
						? {
								...item,
								zone: toZone,
								animation: { fromZone, toZone, progress: 0 },
							}
						: item,
				),
			);
		},
		[selectedItem],
	);

	const [lastVersion, setLastVersion] = useState<number | null>(null);

	// When selected item changes, load its lastVersion
	useEffect(() => {
		if (!selectedItem) {
			setLastVersion(null);
			return;
		}
		const streamId = `item-${selectedItem.sku}`;
		store.load({ streamId }).then((streamState) => {
			if (streamState.ok && streamState.value.type !== "empty") {
				setLastVersion(streamState.value.lastVersion);
			}
		});
	}, [selectedItem]);

	return (
		<div className="relative w-screen h-screen overflow-hidden bg-slate-950">
			<WarehouseCanvas items={canvasItems} />

			<div className="absolute top-4 left-4 z-10">
				<ItemSidebar
					items={items}
					onCreateItem={() => setDialogOpen(true)}
					onSelectItem={setSelectedSku}
				/>
			</div>

			{selectedItem && (
				<div className="absolute bottom-20 left-4 z-10">
					<CommandForm
						selectedSku={selectedItem.sku}
						selectedZone={selectedItem.zone as Zone}
						onExecute={handleExecuteCommand}
						error={commandError}
					/>
				</div>
			)}

			<div className="absolute bottom-2 left-4 right-4 z-10">
				<TimelineBar
					lastVersion={lastVersion}
					currentVersion={replayVersion ?? lastVersion ?? 0}
					onVersionChange={handleReplay}
				/>
			</div>

			<CreateItemDialog
				open={dialogOpen}
				onClose={() => {
					setDialogOpen(false);
					setDialogError(undefined);
				}}
				onCreate={handleCreateItem}
				error={dialogError}
			/>
		</div>
	);
}

function getTargetZone(command: string, _fromZone: Zone): Zone {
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

export default App;
