import { useCallback, useMemo, useState } from "react";
import { CommandForm } from "./components/CommandForm";
import { CreateItemDialog } from "./components/CreateItemDialog";
import { EventLog } from "./components/EventLog";
import { ItemSidebar } from "./components/ItemSidebar";
import { ScenarioButtons } from "./components/ScenarioButtons";
import { StatsPanel } from "./components/StatsPanel";
import { TimelineBar } from "./components/TimelineBar";
import { WarehouseCanvas } from "./components/WarehouseCanvas";
import type { InventoryItem, Zone } from "./domain/types";
import { useAnimation } from "./hooks/useAnimation";
import { useInventory } from "./hooks/useInventory";
import { useReplay } from "./hooks/useReplay";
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

	const inv = useInventory(store);
	const replay = useReplay(store, inv.items, inv.selectedItem);
	const anim = useAnimation();

	const selectedItem = inv.selectedItem;

	const canvasItems = useMemo(() => {
		const source = replay.replayItems ?? inv.items;
		return source.map((item) => ({
			...item,
			animation: anim.animations[item.sku],
		}));
	}, [inv.items, replay.replayItems, anim.animations]);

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

			anim.startAnimation(
				inv.selectedItem!.sku,
				result.fromZone,
				result.toZone,
			);
		},
		[inv.executeCommand, inv.selectedItem, replay.reset, anim.startAnimation],
	);

	const handleRunScenario = useCallback(
		async (name: string) => {
			setScenarioRunning(true);
			setScenarioStep("");
			setCommandError(undefined);
			replay.reset();

			const ctx = {
				addItem: (item: InventoryItem) =>
					inv.setItems((prev) => [...prev, item]),
				updateItemZone: (sku: string, zone: Zone) =>
					inv.setItems((prev) =>
						prev.map((i) => (i.sku === sku ? { ...i, zone } : i)),
					),
				selectItem: inv.selectItem,
				showStep: setScenarioStep,
				showError: setCommandError,
				refresh: inv.refreshUI,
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
		[inv.setItems, inv.selectItem, inv.refreshUI, replay],
	);

	const hasTimeline = inv.lastVersion !== null;

	return (
		<div className="relative w-screen h-screen overflow-hidden bg-slate-950">
			<WarehouseCanvas items={canvasItems} />

			<div className="absolute top-4 left-4 z-10">
				<ItemSidebar
					items={inv.items}
					onCreateItem={() => setDialogOpen(true)}
					onSelectItem={inv.selectItem}
				/>
			</div>

			<div className="absolute top-4 left-1/2 -translate-x-1/2 z-10">
				<a
					href="https://github.com/Brenopms/ts-event-sourcing"
					target="_blank"
					rel="noreferrer"
					className="text-m font-semibold text-blue-400 hover:text-blue-300 transition-colors tracking-wide"
				>
					TS Event Sourcing Demo
				</a>
			</div>

			<div className="absolute top-4 right-4 z-10">
				<StatsPanel lifecycle={replay.replayLifecycle ?? inv.lifecycle} />
			</div>

			<div
				className="absolute bottom-24 left-4 z-30"
				key={`${selectedItem?.sku ?? "none"}-${selectedItem?.zone ?? "none"}`}
			>
				<CommandForm
					selectedSku={selectedItem?.sku ?? null}
					selectedZone={selectedItem?.zone ?? null}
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
