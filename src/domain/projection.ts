import type { Projection } from "@ts-event-sourcing/core";
import { matchEvent } from "@ts-event-sourcing/core";
import type { InventoryItemEvent, ItemLifecycle } from "./types";

export const itemLifecycleProjection: Projection<
	ItemLifecycle,
	InventoryItemEvent
> = {
	initialState: {
		sku: "",
		currentZone: "Receiving",
		zoneHistory: [],
		returnCount: 0,
		totalTime: 0,
	},

	fold: (state, event) => {
		const version = (state.zoneHistory.length ?? 0) + 1;

		return matchEvent(event, {
			ItemCreated: (e) => ({
				...state,
				sku: e.sku,
				currentZone: "Receiving" as const,
				totalTime: version,
				zoneHistory: [
					...state.zoneHistory,
					{ zone: "Receiving" as const, enteredAt: version },
				],
			}),
			ItemReceived: () => ({
				...state,
				currentZone: "Receiving" as const,
				totalTime: version,
				zoneHistory: [
					...state.zoneHistory,
					{ zone: "Receiving" as const, enteredAt: version },
				],
			}),
			ItemStored: () => ({
				...state,
				currentZone: "Storage" as const,
				totalTime: version,
				zoneHistory: [
					...state.zoneHistory,
					{ zone: "Storage" as const, enteredAt: version },
				],
			}),
			ItemPicked: () => ({
				...state,
				currentZone: "Picking" as const,
				totalTime: version,
				zoneHistory: [
					...state.zoneHistory,
					{ zone: "Picking" as const, enteredAt: version },
				],
			}),
			ItemShipped: () => ({
				...state,
				currentZone: "ShippingDock" as const,
				totalTime: version,
				zoneHistory: [
					...state.zoneHistory,
					{ zone: "ShippingDock" as const, enteredAt: version },
				],
			}),
			ItemDispatched: () => ({
				...state,
				currentZone: "Dispatched" as const,
				totalTime: version,
				zoneHistory: [
					...state.zoneHistory,
					{ zone: "Dispatched" as const, enteredAt: version },
				],
			}),
			ItemReturned: () => ({
				...state,
				currentZone: "Storage" as const,
				returnCount: state.returnCount + 1,
				totalTime: version,
				zoneHistory: [
					...state.zoneHistory,
					{ zone: "Storage" as const, enteredAt: version },
				],
			}),
		});
	},
};
