import { createAggregate, loadAggregate } from "@ts-event-sourcing/core";
import { useCallback, useEffect, useRef, useState } from "react";
import { CommandForm } from "./components/CommandForm";
import { CreateItemDialog } from "./components/CreateItemDialog";
import { ItemSidebar } from "./components/ItemSidebar";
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

	const itemsRef = useRef(items);
	itemsRef.current = items;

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

	const selectedItem = items.find((i) => i.sku === _selectedSku) ?? null;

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

			// Execute the command first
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

			// Start animation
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

	return (
		<div className="relative w-screen h-screen overflow-hidden bg-slate-950">
			<WarehouseCanvas items={items} />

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
