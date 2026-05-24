import {
	createAggregate,
	loadAggregate,
	project,
	rebuildAggregate,
} from "@ts-event-sourcing/core";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CommandForm } from "./components/CommandForm";
import { CreateItemDialog } from "./components/CreateItemDialog";
import type { EventLogEntry } from "./components/EventLog";
import { EventLog } from "./components/EventLog";
import { ItemSidebar } from "./components/ItemSidebar";
import { ScenarioButtons } from "./components/ScenarioButtons";
import { StatsPanel } from "./components/StatsPanel";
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
import { itemLifecycleProjection } from "./domain/projection";
import type { ItemLifecycle, Zone } from "./domain/types";
import type { RenderItem } from "./render/warehouse-renderer";
import {
	runBulkActivity,
	runErrorDemo,
	runHappyPath,
	runReturnScenario,
} from "./scenarios";
import { store } from "./store/event-store";

function App() {
	const [items, setItems] = useState<RenderItem[]>([]);
	const [dialogOpen, setDialogOpen] = useState(false);
	const [dialogError, setDialogError] = useState<string>();
	const [_selectedSku, setSelectedSku] = useState<string>();
	const [commandError, setCommandError] = useState<string>();
	const [replayVersion, setReplayVersion] = useState<number | null>(null);
	const [replayItems, setReplayItems] = useState<RenderItem[] | null>(null);
	const [lastVersion, setLastVersion] = useState<number | null>(null);
	const [eventLog, setEventLog] = useState<EventLogEntry[] | null>(null);
	const [lifecycle, setLifecycle] = useState<ItemLifecycle | null>(null);
	const [scenarioRunning, setScenarioRunning] = useState(false);
	const [scenarioStep, setScenarioStep] = useState("");

	const selectedItem = items.find((i) => i.sku === _selectedSku) ?? null;

	// When selected SKU changes, load lastVersion + events from store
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
	}, [_selectedSku]);

	useEffect(() => {
		loadItemEvents();
	}, [loadItemEvents]);

	// Compute canvas items: use replayItems when scrubbing history
	const canvasItems = useMemo(() => {
		if (replayItems !== null) return replayItems;
		return items;
	}, [items, replayItems]);

	// Animation tick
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

	const handleRunScenario = useCallback(
		async (name: string) => {
			setScenarioRunning(true);
			setScenarioStep("");
			setCommandError(undefined);
			setReplayVersion(null);
			setReplayItems(null);

			const ctx = {
				setItems,
				setSelectedSku,
				setCurrentStep: setScenarioStep,
				setCommandError,
				refreshUI: loadItemEvents,
			};

			try {
				switch (name) {
					case "happy-path":
						await runHappyPath(ctx);
						break;
					case "return-scenario":
						await runReturnScenario(ctx);
						break;
					case "error-demo":
						await runErrorDemo(ctx);
						break;
					case "bulk-activity":
						await runBulkActivity(ctx);
						break;
				}
			} finally {
				setScenarioRunning(false);
				setScenarioStep("");
			}
		},
		[loadItemEvents],
	);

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

			if (!loaded.ok) return;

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

			// Refresh event log and lastVersion after command
			loadItemEvents();
		},
		[selectedItem, loadItemEvents],
	);

	const handleReplay = useCallback(
		async (version: number) => {
			if (!selectedItem) return;
			setReplayVersion(version);

			const streamId = `item-${selectedItem.sku}`;

			if (version === 0) {
				setReplayItems(
					items.map((i) =>
						i.sku === selectedItem.sku
							? { ...i, zone: "Receiving" as Zone, animation: undefined }
							: i,
					),
				);
				setLifecycle(null);
				return;
			}

			const streamState = await store.load({ streamId, toVersion: version });
			if (!streamState.ok || streamState.value.type === "empty") return;

			const state = rebuildAggregate({
				aggregate: inventoryItemAggregate,
				stream: streamState.value,
			});

			// Load projection at historical version
			const projResult = await project({
				store,
				streamId,
				projection: itemLifecycleProjection,
				options: { toVersion: version },
			});
			if (projResult.ok) {
				setLifecycle(projResult.value.state);
			}

			const latestState = await store.load({ streamId });
			if (!latestState.ok || latestState.value.type === "empty") return;

			if (version >= latestState.value.lastVersion) {
				setReplayItems(null);
				return;
			}

			setReplayItems(
				items.map((i) =>
					i.sku === selectedItem.sku
						? { sku: i.sku, zone: state.zone as Zone, animation: undefined }
						: i,
				),
			);
		},
		[selectedItem, items],
	);

	// Reset replay when selected SKU changes
	useEffect(() => {
		setReplayVersion(null);
		setReplayItems(null);
	}, [_selectedSku]);

	const hasTimeline = lastVersion !== null;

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

			<div className="absolute top-4 right-4 z-10">
				<StatsPanel lifecycle={lifecycle} />
			</div>

			<div className="absolute bottom-24 left-4 z-30">
				<CommandForm
					selectedSku={selectedItem?.sku ?? null}
					selectedZone={(selectedItem?.zone as Zone) ?? null}
					onExecute={handleExecuteCommand}
					error={commandError}
				/>
			</div>

			<div className="absolute bottom-12 left-4 right-4 z-20">
				<EventLog events={eventLog} onJumpToVersion={handleReplay} />
			</div>

			<div className="absolute bottom-2 left-4 right-4 z-10">
				<TimelineBar
					lastVersion={lastVersion}
					currentVersion={replayVersion ?? lastVersion ?? 0}
					onVersionChange={handleReplay}
				/>
			</div>

			<div
				className={`absolute ${
					hasTimeline ? "bottom-20" : "bottom-2"
				} left-1/2 -translate-x-1/2 z-30 transition-all duration-200`}
			>
				<ScenarioButtons
					running={scenarioRunning}
					currentStep={scenarioStep}
					onRunScenario={handleRunScenario}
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
