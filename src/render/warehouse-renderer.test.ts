import { describe, expect, test } from "vitest";
import type { RenderItem, ZoneLayout } from "./warehouse-renderer";
import {
	computeItemPositions,
	computePaths,
	computeZoneLayout,
} from "./warehouse-renderer";

describe("computeZoneLayout", () => {
	test("returns 5 zones within the given dimensions", () => {
		const layout = computeZoneLayout(1000, 800);

		expect(layout.zones).toHaveLength(5);
	});

	test("all zones are placed within the canvas bounds", () => {
		const w = 1000;
		const h = 800;
		const layout = computeZoneLayout(w, h);

		for (const zone of layout.zones) {
			expect(zone.x).toBeGreaterThanOrEqual(0);
			expect(zone.y).toBeGreaterThanOrEqual(0);
			expect(zone.x + zone.w).toBeLessThanOrEqual(w);
			expect(zone.y + zone.h).toBeLessThanOrEqual(h);
		}
	});

	test("Receiving is top-left, Dispatched is top-right, ShippingDock is bottom-right, Picking is bottom-center", () => {
		const layout = computeZoneLayout(1000, 800);
		const byId = Object.fromEntries(layout.zones.map((z) => [z.id, z]));

		// Receiving: leftmost zone
		const receiving = byId.Receiving;
		expect(receiving.x).toBeLessThan(byId.Storage.x);
		expect(receiving.y).toBeLessThan(byId.Picking.y);

		// Dispatched: top-right
		const dispatched = byId.Dispatched;
		expect(dispatched.x).toBeGreaterThan(byId.ShippingDock.x);

		// ShippingDock: bottom-right
		const shipping = byId.ShippingDock;
		expect(shipping.y).toBeGreaterThan(byId.Dispatched.y);

		// Picking: below Storage
		const storage = byId.Storage;
		const picking = byId.Picking;
		expect(picking.y).toBeGreaterThan(storage.y + storage.h * 0.5);
	});
});

describe("ZoneLayout types", () => {
	test("ZoneLayout contains zones array with id, x, y, w, h, color", () => {
		const layout: ZoneLayout = {
			zones: [
				{
					id: "Receiving",
					x: 0,
					y: 0,
					w: 100,
					h: 100,
					color: "#60a5fa",
				},
			],
		};

		expect(layout.zones[0].id).toBe("Receiving");
		expect(layout.zones[0].color).toBe("#60a5fa");
	});
});

describe("computePaths", () => {
	test("returns 4 forward paths and 1 return path", () => {
		const layout = computeZoneLayout(1000, 800);
		const paths = computePaths(layout);

		const forwardPaths = paths.filter((p) => p.type === "forward");
		const returnPaths = paths.filter((p) => p.type === "return");

		expect(forwardPaths).toHaveLength(4);
		expect(returnPaths).toHaveLength(1);
	});

	test("forward paths connect zones in the correct order", () => {
		const layout = computeZoneLayout(1000, 800);
		const paths = computePaths(layout);
		const forwardPaths = paths.filter((p) => p.type === "forward");

		const order = forwardPaths.map((p) => p.fromZone);
		expect(order).toEqual(["Receiving", "Storage", "Picking", "ShippingDock"]);
	});

	test("return path goes from Picking back to Storage", () => {
		const layout = computeZoneLayout(1000, 800);
		const paths = computePaths(layout);
		const returnPath = paths.find((p) => p.type === "return");

		expect(returnPath?.fromZone).toBe("Picking");
		expect(returnPath?.toZone).toBe("Storage");
	});

	test("each path has valid start and end points within zone bounds", () => {
		const layout = computeZoneLayout(1000, 800);
		const byId = Object.fromEntries(layout.zones.map((z) => [z.id, z]));
		const paths = computePaths(layout);

		for (const path of paths) {
			const fromZone = byId[path.fromZone];
			const toZone = byId[path.toZone];

			expect(path.from.x).toBeGreaterThanOrEqual(fromZone.x);
			expect(path.from.x).toBeLessThanOrEqual(fromZone.x + fromZone.w);
			expect(path.from.y).toBeGreaterThanOrEqual(fromZone.y);
			expect(path.from.y).toBeLessThanOrEqual(fromZone.y + fromZone.h);

			expect(path.to.x).toBeGreaterThanOrEqual(toZone.x);
			expect(path.to.x).toBeLessThanOrEqual(toZone.x + toZone.w);
			expect(path.to.y).toBeGreaterThanOrEqual(toZone.y);
			expect(path.to.y).toBeLessThanOrEqual(toZone.y + toZone.h);
		}
	});
});

describe("computeItemPositions", () => {
	test("returns empty array when no items", () => {
		const layout = computeZoneLayout(1000, 800);
		const positions = computeItemPositions(layout, []);
		expect(positions).toHaveLength(0);
	});

	test("places item in its assigned zone", () => {
		const layout = computeZoneLayout(1000, 800);
		const byId = Object.fromEntries(layout.zones.map((z) => [z.id, z]));

		const items: RenderItem[] = [{ sku: "ABC-001", zone: "Receiving" }];

		const positions = computeItemPositions(layout, items);
		expect(positions).toHaveLength(1);

		const pos = positions[0];
		const zone = byId[pos.zone];

		expect(pos.x).toBeGreaterThanOrEqual(zone.x);
		expect(pos.x).toBeLessThanOrEqual(zone.x + zone.w);
		expect(pos.y).toBeGreaterThanOrEqual(zone.y);
		expect(pos.y).toBeLessThanOrEqual(zone.y + zone.h);
	});

	test("spreads multiple items in the same zone so they do not overlap", () => {
		const layout = computeZoneLayout(1000, 800);

		const items: RenderItem[] = [
			{ sku: "A", zone: "Storage" },
			{ sku: "B", zone: "Storage" },
			{ sku: "C", zone: "Storage" },
		];

		const positions = computeItemPositions(layout, items);

		const uniquePositions = new Set(positions.map((p) => `${p.x},${p.y}`));
		expect(uniquePositions.size).toBe(3);
	});

	test("items in different zones are placed in their respective zones", () => {
		const layout = computeZoneLayout(1000, 800);
		const byId = Object.fromEntries(layout.zones.map((z) => [z.id, z]));

		const items: RenderItem[] = [
			{ sku: "A", zone: "Receiving" },
			{ sku: "B", zone: "Storage" },
			{ sku: "C", zone: "Dispatched" },
		];

		const positions = computeItemPositions(layout, items);

		for (const pos of positions) {
			const zone = byId[pos.zone];
			expect(pos.x).toBeGreaterThanOrEqual(zone.x);
			expect(pos.x).toBeLessThanOrEqual(zone.x + zone.w);
			expect(pos.y).toBeGreaterThanOrEqual(zone.y);
			expect(pos.y).toBeLessThanOrEqual(zone.y + zone.h);
		}
	});

	test("lerps position between two zones when animation is active", () => {
		const layout = computeZoneLayout(1000, 800);
		const byId = Object.fromEntries(layout.zones.map((z) => [z.id, z]));

		const items: RenderItem[] = [
			{
				sku: "ANIM-001",
				zone: "Storage",
				animation: { fromZone: "Receiving", toZone: "Storage", progress: 0.5 },
			},
		];

		const positions = computeItemPositions(layout, items);
		expect(positions).toHaveLength(1);

		const pos = positions[0];
		const fromZone = byId.Receiving;
		const toZone = byId.Storage;

		// Should be roughly halfway between the two zone centers
		const fromCenterX = fromZone.x + fromZone.w / 2;
		const toCenterX = toZone.x + toZone.w / 2;
		const expectedX = fromCenterX + (toCenterX - fromCenterX) * 0.5;

		expect(pos.x).toBeCloseTo(expectedX, -1);
	});

	test("item at progress 0 is at source zone center", () => {
		const layout = computeZoneLayout(1000, 800);
		const byId = Object.fromEntries(layout.zones.map((z) => [z.id, z]));

		const items: RenderItem[] = [
			{
				sku: "ANIM-002",
				zone: "Storage",
				animation: { fromZone: "Receiving", toZone: "Storage", progress: 0.0 },
			},
		];

		const positions = computeItemPositions(layout, items);
		const fromZone = byId.Receiving;
		const fromCenterX = fromZone.x + fromZone.w / 2;

		expect(positions[0].x).toBeCloseTo(fromCenterX, -1);
	});
});
