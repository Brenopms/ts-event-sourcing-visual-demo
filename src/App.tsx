import { useCallback, useEffect, useMemo, useState } from "react";
import { CommandForm } from "./components/CommandForm";
import { CreateItemDialog } from "./components/CreateItemDialog";
import { EventLog } from "./components/EventLog";
import { ItemSidebar } from "./components/ItemSidebar";
import { ScenarioButtons } from "./components/ScenarioButtons";
import { StatsPanel } from "./components/StatsPanel";
import { TimelineBar } from "./components/TimelineBar";
import { WarehouseCanvas } from "./components/WarehouseCanvas";
import type { Zone } from "./domain/types";
import { useInventory } from "./hooks/useInventory";
import { useReplay } from "./hooks/useReplay";
import type { RenderItem } from "./render/warehouse-renderer";
import {
	runBulkActivity,
	runErrorDemo,
	runHappyPath,
	runReturnScenario,
} from "./scenarios";
import { store } from "./store/event-store";

function App() {
	const [dialogOpen, setDialogOpen] = useState(false);
	const [dialogError, setDialogError] = useState<string>();
	const [commandError, setCommandError] = useState<string>();
	const [scenarioRunning, setScenarioRunning] = useState(false);
	const [scenarioStep, setScenarioStep] = useState("");
	const [animations, setAnimations] = useState<
		Record<string, { fromZone: string; toZone: string; progress: number }>
	>({});

	const inv = useInventory(store);
	const replay = useReplay(store, inv.items, inv.selectedItem);

	const selectedItem = inv.selectedItem;

	// Derive canvas items from inventory items + animations
	const canvasItems = useMemo(() => {
		const source = replay.replayItems ?? inv.items;
		return source.map((item) => ({
			...item,
			animation: animations[item.sku],
		})) as RenderItem[];
	}, [inv.items, replay.replayItems, animations]);

	// Animation tick
	useEffect(() => {
		let rafId: number;
		const tick = () => {
			setAnimations((prev) => {
				const next = { ...prev };
				let changed = false;
				for (const sku of Object.keys(next)) {
					const newProgress = next[sku].progress + 0.02;
					if (newProgress >= 1) {
						delete next[sku];
						changed = true;
					} else {
						next[sku] = { ...next[sku], progress: newProgress };
						changed = true;
					}
				}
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
			const result = await inv.createItem(sku, quantity);
			if (!result.ok) {
				setDialogError(result.error);
				return;
			}
			setDialogOpen(false);
		},
		[inv.createItem],
	);

	const handleExecuteCommand = useCallback(
		async (command: string) => {
			setCommandError(undefined);
			replay.reset();

			const result = await inv.executeCommand(command);
			if (!result.ok) {
				setCommandError(result.error);
				return;
			}

			setAnimations((prev) => ({
				...prev,
				[inv.selectedItem!.sku]: {
					fromZone: result.fromZone,
					toZone: result.toZone,
					progress: 0,
				},
			}));
		},
		[inv.executeCommand, inv.selectedItem, replay.reset],
	);

	const handleRunScenario = useCallback(
		async (name: string) => {
			setScenarioRunning(true);
			setScenarioStep("");
			setCommandError(undefined);
			replay.reset();

			const ctx = {
				setItems: inv.setItems,
				setSelectedSku: inv.selectItem,
				setCurrentStep: setScenarioStep,
				setCommandError,
				refreshUI: inv.refreshUI,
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
		[inv.setItems, inv.selectItem, inv.refreshUI],
	);

	const hasTimeline = inv.lastVersion !== null;

	return (
		<div className="relative w-screen h-screen overflow-hidden bg-slate-950">
			<WarehouseCanvas items={canvasItems} />

			<div className="absolute top-4 left-4 z-10">
				<ItemSidebar
					items={canvasItems}
					onCreateItem={() => setDialogOpen(true)}
					onSelectItem={inv.selectItem}
				/>
			</div>

			<div className="absolute top-4 right-4 z-10">
				<StatsPanel lifecycle={replay.replayLifecycle ?? inv.lifecycle} />
			</div>

			<div className="absolute bottom-24 left-4 z-30">
				<CommandForm
					selectedSku={selectedItem?.sku ?? null}
					selectedZone={(selectedItem?.zone as Zone) ?? null}
					onExecute={handleExecuteCommand}
					error={commandError}
				/>
			</div>

			<div className="absolute bottom-12 left-4 right-4 z-40">
				<EventLog
					events={inv.eventLog}
					onJumpToVersion={replay.jumpToVersion}
				/>
			</div>

			<div className="absolute bottom-2 left-4 right-4 z-10">
				<TimelineBar
					lastVersion={inv.lastVersion}
					currentVersion={replay.replayVersion ?? inv.lastVersion ?? 0}
					onVersionChange={replay.jumpToVersion}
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

export default App;
