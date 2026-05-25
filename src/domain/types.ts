export type Zone =
	| "Receiving"
	| "Storage"
	| "Picking"
	| "ShippingDock"
	| "Dispatched";

export type InventoryItem = {
	sku: string;
	zone: Zone;
};

export type ItemStatus = "Available" | "Damaged" | "Dispatched";

export type InventoryItemState = {
	sku: string;
	quantity: number;
	zone: Zone;
	status: ItemStatus;
};

export type InventoryItemEvent =
	| { type: "ItemCreated"; sku: string; quantity: number }
	| { type: "ItemReceived"; sku: string; quantity: number }
	| { type: "ItemStored"; sku: string; zone: "Storage" }
	| { type: "ItemPicked"; sku: string }
	| { type: "ItemShipped"; sku: string }
	| { type: "ItemDispatched"; sku: string }
	| { type: "ItemReturned"; sku: string; reason: string };

export type CreateItemCommand = { sku: string; quantity: number };
export type ReceiveItemCommand = { quantity: number };
export type StoreItemCommand = Record<never, never>;
export type PickItemCommand = Record<never, never>;
export type ShipItemCommand = Record<never, never>;
export type DispatchItemCommand = Record<never, never>;
export type ReturnItemCommand = { reason: string };

export type InventoryError =
	| { type: "AlreadyDispatched" }
	| { type: "AlreadyShipped" }
	| { type: "CannotShipBeforePicking" }
	| { type: "CannotPickFromWrongZone"; currentZone: Zone }
	| { type: "CannotReturnFromWrongZone"; currentZone: Zone };

export type ZoneEntry = { zone: Zone; enteredAt: number };

export type ItemLifecycle = {
	sku: string;
	currentZone: Zone;
	zoneHistory: ZoneEntry[];
	returnCount: number;
	totalTime: number;
};
