import { describe, expect, test } from "vitest";
import { getTargetZone, ZONE_TRANSITIONS } from "./zone-transitions";

describe("ZONE_TRANSITIONS", () => {
	test("all 5 zones are defined", () => {
		expect(ZONE_TRANSITIONS.Receiving).toBeDefined();
		expect(ZONE_TRANSITIONS.Storage).toBeDefined();
		expect(ZONE_TRANSITIONS.Picking).toBeDefined();
		expect(ZONE_TRANSITIONS.ShippingDock).toBeDefined();
		expect(ZONE_TRANSITIONS.Dispatched).toBeDefined();
	});

	test("Receiving has only Store to Storage", () => {
		expect(ZONE_TRANSITIONS.Receiving).toHaveLength(1);
		expect(ZONE_TRANSITIONS.Receiving[0].command).toBe("Store");
		expect(ZONE_TRANSITIONS.Receiving[0].targetZone).toBe("Storage");
	});

	test("Storage has Pick and Return", () => {
		const commands = ZONE_TRANSITIONS.Storage.map((t) => t.command);
		expect(commands).toContain("Pick");
		expect(commands).toContain("Return");
	});

	test("Picking has Ship and Return", () => {
		const commands = ZONE_TRANSITIONS.Picking.map((t) => t.command);
		expect(commands).toContain("Ship");
		expect(commands).toContain("Return");
	});

	test("ShippingDock has only Dispatch", () => {
		expect(ZONE_TRANSITIONS.ShippingDock).toHaveLength(1);
		expect(ZONE_TRANSITIONS.ShippingDock[0].command).toBe("Dispatch");
		expect(ZONE_TRANSITIONS.ShippingDock[0].targetZone).toBe("Dispatched");
	});

	test("Dispatched has no commands", () => {
		expect(ZONE_TRANSITIONS.Dispatched).toHaveLength(0);
	});
});

describe("getTargetZone", () => {
	test("returns Storage for Store and Return", () => {
		expect(getTargetZone("Store")).toBe("Storage");
		expect(getTargetZone("Return")).toBe("Storage");
	});

	test("returns Picking for Pick", () => {
		expect(getTargetZone("Pick")).toBe("Picking");
	});

	test("returns ShippingDock for Ship", () => {
		expect(getTargetZone("Ship")).toBe("ShippingDock");
	});

	test("returns Dispatched for Dispatch", () => {
		expect(getTargetZone("Dispatch")).toBe("Dispatched");
	});

	test("returns Receiving for unknown command", () => {
		expect(getTargetZone("Unknown")).toBe("Receiving");
	});
});
