import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";
import { EventLog } from "./EventLog";

const sampleEvents = [
	{
		eventNumber: 1,
		type: "ItemCreated",
		payload: 'sku="ABC" quantity=5',
		version: 1,
		streamId: "item-ABC",
		idempotencyKey: "abc-123",
	},
	{
		eventNumber: 2,
		type: "ItemStored",
		payload: 'zone="Storage"',
		version: 2,
		streamId: "item-ABC",
		idempotencyKey: "abc-456",
	},
];

describe("EventLog", () => {
	test("renders event rows with number, type badge, payload, and version", () => {
		render(<EventLog events={sampleEvents} onJumpToVersion={() => {}} />);

		expect(screen.getByText("#1")).toBeDefined();
		expect(screen.getByText("ItemCreated")).toBeDefined();
		expect(screen.getByText('sku="ABC" quantity=5')).toBeDefined();
		expect(screen.getByText("v=1")).toBeDefined();
		expect(screen.getByText("#2")).toBeDefined();
		expect(screen.getByText("ItemStored")).toBeDefined();
	});

	test("renders invisible wrapper with transition classes when events is null", () => {
		const { container } = render(
			<EventLog events={null} onJumpToVersion={() => {}} />,
		);

		const wrapper = container.firstChild as HTMLElement;
		expect(wrapper).toBeDefined();
		expect(wrapper.className).toContain("opacity-0");
		expect(wrapper.className).toContain("pointer-events-none");
		expect(wrapper.className).toContain("transition-opacity");
		expect(wrapper.className).toContain("duration-200");
	});

	test("renders with full opacity when events are provided", () => {
		const { container } = render(
			<EventLog events={sampleEvents} onJumpToVersion={() => {}} />,
		);

		const wrapper = container.firstChild as HTMLElement;
		expect(wrapper.className).toContain("opacity-100");
		expect(wrapper.className).not.toContain("opacity-0");
	});

	test("collapses and expands via toggle button", async () => {
		const user = userEvent.setup();

		const { container } = render(
			<EventLog events={sampleEvents} onJumpToVersion={() => {}} />,
		);

		const tableWrapper = container.querySelector(".max-h-48");

		// Initially collapsed — table has "hidden" class
		expect(screen.getByRole("button", { name: /expand/i })).toBeDefined();
		expect(tableWrapper?.className).toContain("hidden");

		// Click to expand
		await user.click(screen.getByRole("button", { name: /expand/i }));
		expect(screen.getByRole("button", { name: /collapse/i })).toBeDefined();
		expect(tableWrapper?.className).not.toContain("hidden");

		// Click to collapse again
		await user.click(screen.getByRole("button", { name: /collapse/i }));
		expect(tableWrapper?.className).toContain("hidden");
	});

	test("clicking an event row calls onJumpToVersion with the version", async () => {
		const user = userEvent.setup();
		let jumped = -1;

		render(
			<EventLog
				events={sampleEvents}
				onJumpToVersion={(v) => {
					jumped = v;
				}}
			/>,
		);

		await user.click(screen.getByText("#1"));
		expect(jumped).toBe(1);

		await user.click(screen.getByText("#2"));
		expect(jumped).toBe(2);
	});

	test("displays stream ID and idempotency key for each event", () => {
		render(<EventLog events={sampleEvents} onJumpToVersion={() => {}} />);

		const streamIds = screen.getAllByText("item-ABC");
		expect(streamIds).toHaveLength(2);
		expect(screen.getByText("abc-123")).toBeDefined();
		expect(screen.getByText("abc-456")).toBeDefined();
	});
});
