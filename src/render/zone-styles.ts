import type { Zone } from "../domain/types";

export const ZONE_BADGES: Record<Zone, string> = {
	Receiving: "bg-blue-500/20 text-blue-400",
	Storage: "bg-green-500/20 text-green-400",
	Picking: "bg-yellow-500/20 text-yellow-400",
	ShippingDock: "bg-red-500/20 text-red-400",
	Dispatched: "bg-purple-500/20 text-purple-400",
};
