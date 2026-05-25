import type { Zone } from "./types";

export const ZONE_TRANSITIONS: Record<
	Zone,
	readonly { command: string; targetZone: Zone }[]
> = {
	Receiving: [{ command: "Store", targetZone: "Storage" }],
	Storage: [
		{ command: "Pick", targetZone: "Picking" },
		{ command: "Return", targetZone: "Storage" },
	],
	Picking: [
		{ command: "Ship", targetZone: "ShippingDock" },
		{ command: "Return", targetZone: "Storage" },
	],
	ShippingDock: [{ command: "Dispatch", targetZone: "Dispatched" }],
	Dispatched: [],
};

export function getTargetZone(command: string): Zone {
	for (const transitions of Object.values(ZONE_TRANSITIONS)) {
		for (const t of transitions) {
			if (t.command === command) return t.targetZone;
		}
	}
	return "Receiving";
}
