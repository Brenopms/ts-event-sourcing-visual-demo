import { describe, expect, test } from "vitest";
import { ZONE_BADGES } from "./zone-styles";

describe("ZONE_BADGES", () => {
	test("has entries for all 5 zones", () => {
		expect(ZONE_BADGES.Receiving).toBeDefined();
		expect(ZONE_BADGES.Storage).toBeDefined();
		expect(ZONE_BADGES.Picking).toBeDefined();
		expect(ZONE_BADGES.ShippingDock).toBeDefined();
		expect(ZONE_BADGES.Dispatched).toBeDefined();
	});

	test("each zone maps to Tailwind classes", () => {
		for (const classes of Object.values(ZONE_BADGES)) {
			expect(classes).toContain("bg-");
			expect(classes).toContain("text-");
		}
	});
});
