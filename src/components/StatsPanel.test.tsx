import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import type { ItemLifecycle } from "../domain/types";
import { StatsPanel } from "./StatsPanel";

const sampleLifecycle: ItemLifecycle = {
	sku: "ABC-001",
	currentZone: "Picking",
	zoneHistory: [
		{ zone: "Receiving", enteredAt: 1 },
		{ zone: "Storage", enteredAt: 2 },
		{ zone: "Picking", enteredAt: 3 },
	],
	returnCount: 0,
	totalTime: 3,
};

const returnedLifecycle: ItemLifecycle = {
	sku: "RET-001",
	currentZone: "Storage",
	zoneHistory: [
		{ zone: "Receiving", enteredAt: 1 },
		{ zone: "Storage", enteredAt: 2 },
		{ zone: "Picking", enteredAt: 3 },
		{ zone: "Storage", enteredAt: 4 },
	],
	returnCount: 1,
	totalTime: 4,
};

describe("StatsPanel", () => {
	test("renders current zone badge and SKU", () => {
		render(<StatsPanel lifecycle={sampleLifecycle} />);

		expect(screen.getByText("ABC-001")).toBeDefined();
		const badges = screen.getAllByText("Picking");
		expect(badges.length).toBeGreaterThanOrEqual(2);
	});

	test("renders zone history entries", () => {
		const { container } = render(<StatsPanel lifecycle={sampleLifecycle} />);

		const historyItems = container.querySelectorAll("ul li");
		expect(historyItems).toHaveLength(3);
	});

	test("renders return count", () => {
		const { container } = render(<StatsPanel lifecycle={returnedLifecycle} />);

		// returns count should be 1
		const returnsRow = container.querySelector(".space-y-1");
		const values = returnsRow?.querySelectorAll(".font-mono");
		expect(values?.[0]?.textContent).toBe("1");
	});

	test("renders invisible wrapper with transition classes when lifecycle is null", () => {
		const { container } = render(<StatsPanel lifecycle={null} />);

		const wrapper = container.firstChild as HTMLElement;
		expect(wrapper).toBeDefined();
		expect(wrapper.className).toContain("opacity-0");
		expect(wrapper.className).toContain("pointer-events-none");
		expect(wrapper.className).toContain("transition-opacity");
		expect(wrapper.className).toContain("duration-200");
	});

	test("renders with full opacity when lifecycle is provided", () => {
		const { container } = render(<StatsPanel lifecycle={sampleLifecycle} />);

		const wrapper = container.firstChild as HTMLElement;
		expect(wrapper.className).toContain("opacity-100");
		expect(wrapper.className).not.toContain("opacity-0");
	});
});
