import { createAggregate, loadAggregate } from "@ts-event-sourcing/core";
import { useCallback, useState } from "react";
import { CreateItemDialog } from "./components/CreateItemDialog";
import { ItemSidebar } from "./components/ItemSidebar";
import { WarehouseCanvas } from "./components/WarehouseCanvas";
import {
	createItemCommand,
	inventoryItemAggregate,
} from "./domain/inventory-item";
import type { Zone } from "./domain/types";
import type { RenderItem } from "./render/warehouse-renderer";
import { store } from "./store/event-store";

function App() {
	const [items, setItems] = useState<RenderItem[]>([]);
	const [dialogOpen, setDialogOpen] = useState(false);
	const [dialogError, setDialogError] = useState<string>();
	const [_selectedSku, setSelectedSku] = useState<string>();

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
				{ sku: loaded.value.state.sku, zone: loaded.value.state.zone as Zone },
			]);
			setDialogOpen(false);
			setDialogError(undefined);
		},
		[],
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
