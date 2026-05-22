import type {
	AggregateDefinition,
	CommandHandler,
} from "@ts-event-sourcing/core";
import { defineCommand, Err, matchEvent, Ok } from "@ts-event-sourcing/core";
import type {
	CreateItemCommand,
	DispatchItemCommand,
	InventoryError,
	InventoryItemEvent,
	InventoryItemState,
	PickItemCommand,
	ReceiveItemCommand,
	ReturnItemCommand,
	ShipItemCommand,
	StoreItemCommand,
} from "./types";

export const inventoryItemAggregate: AggregateDefinition<
	InventoryItemState,
	InventoryItemEvent
> = {
	initialState: {
		sku: "",
		quantity: 0,
		zone: "Receiving",
		status: "Available",
	},

	reduce: (state, event) =>
		matchEvent(event, {
			ItemCreated: (e) => ({
				...state,
				sku: e.sku,
				quantity: e.quantity,
				zone: "Receiving" as const,
				status: "Available" as const,
			}),
			ItemReceived: (e) => ({
				...state,
				quantity: e.quantity,
				zone: "Receiving" as const,
				status: "Available" as const,
			}),
			ItemStored: () => ({
				...state,
				zone: "Storage" as const,
			}),
			ItemPicked: () => ({
				...state,
				zone: "Picking" as const,
			}),
			ItemShipped: () => ({
				...state,
				zone: "ShippingDock" as const,
			}),
			ItemDispatched: () => ({
				...state,
				zone: "Dispatched" as const,
				status: "Dispatched" as const,
			}),
			ItemReturned: () => ({
				...state,
				zone: "Storage" as const,
			}),
		}),
};

export const createItemHandler: CommandHandler<
	InventoryItemState,
	CreateItemCommand,
	InventoryItemEvent,
	never
> = ({ command }) =>
	Ok([{ type: "ItemCreated", sku: command.sku, quantity: command.quantity }]);

export const receiveItemHandler: CommandHandler<
	InventoryItemState,
	ReceiveItemCommand,
	InventoryItemEvent,
	InventoryError
> = ({ state, command }) => {
	if (state.status === "Dispatched") {
		return Err({ type: "AlreadyDispatched" });
	}
	return Ok([
		{ type: "ItemReceived", sku: state.sku, quantity: command.quantity },
	]);
};

export const storeItemHandler: CommandHandler<
	InventoryItemState,
	StoreItemCommand,
	InventoryItemEvent,
	InventoryError
> = ({ state }) =>
	Ok([{ type: "ItemStored", sku: state.sku, zone: "Storage" }]);

export const pickItemHandler: CommandHandler<
	InventoryItemState,
	PickItemCommand,
	InventoryItemEvent,
	InventoryError
> = ({ state }) => {
	if (state.zone !== "Storage") {
		return Err({
			type: "CannotPickFromWrongZone",
			currentZone: state.zone,
		});
	}
	return Ok([{ type: "ItemPicked", sku: state.sku }]);
};

export const shipItemHandler: CommandHandler<
	InventoryItemState,
	ShipItemCommand,
	InventoryItemEvent,
	InventoryError
> = ({ state }) => {
	if (state.zone === "Dispatched") {
		return Err({ type: "AlreadyDispatched" });
	}
	if (state.zone !== "Picking") {
		return Err({ type: "CannotShipBeforePicking" });
	}
	return Ok([{ type: "ItemShipped", sku: state.sku }]);
};

export const dispatchItemHandler: CommandHandler<
	InventoryItemState,
	DispatchItemCommand,
	InventoryItemEvent,
	InventoryError
> = ({ state }) => {
	if (state.zone === "Dispatched") {
		return Err({ type: "AlreadyDispatched" });
	}
	if (state.zone !== "ShippingDock") {
		return Err({ type: "CannotShipBeforePicking" });
	}
	return Ok([{ type: "ItemDispatched", sku: state.sku }]);
};

export const returnItemHandler: CommandHandler<
	InventoryItemState,
	ReturnItemCommand,
	InventoryItemEvent,
	InventoryError
> = ({ state, command }) => {
	if (state.zone !== "Picking") {
		return Err({
			type: "CannotReturnFromWrongZone",
			currentZone: state.zone,
		});
	}
	return Ok([{ type: "ItemReturned", sku: state.sku, reason: command.reason }]);
};

export const createItemCommand = defineCommand({
	aggregate: inventoryItemAggregate,
	handler: createItemHandler,
});

export const receiveItemCommand = defineCommand({
	aggregate: inventoryItemAggregate,
	handler: receiveItemHandler,
});

export const storeItemCommand = defineCommand({
	aggregate: inventoryItemAggregate,
	handler: storeItemHandler,
});

export const pickItemCommand = defineCommand({
	aggregate: inventoryItemAggregate,
	handler: pickItemHandler,
});

export const shipItemCommand = defineCommand({
	aggregate: inventoryItemAggregate,
	handler: shipItemHandler,
});

export const dispatchItemCommand = defineCommand({
	aggregate: inventoryItemAggregate,
	handler: dispatchItemHandler,
});

export const returnItemCommand = defineCommand({
	aggregate: inventoryItemAggregate,
	handler: returnItemHandler,
});
