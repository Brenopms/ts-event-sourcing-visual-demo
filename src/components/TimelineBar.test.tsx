import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";
import { TimelineBar } from "./TimelineBar";

describe("TimelineBar", () => {
	test("renders version counter as v=current / lastVersion", () => {
		render(
			<TimelineBar
				lastVersion={5}
				currentVersion={3}
				onVersionChange={() => {}}
			/>,
		);

		expect(screen.getByText(/v=3/)).toBeDefined();
		expect(screen.getByText(/5/)).toBeDefined();
	});

	test("renders invisible wrapper with transition classes when no item is selected", () => {
		const { container } = render(
			<TimelineBar
				lastVersion={null}
				currentVersion={0}
				onVersionChange={() => {}}
			/>,
		);

		const wrapper = container.firstChild as HTMLElement;
		expect(wrapper).toBeDefined();
		expect(wrapper.className).toContain("opacity-0");
		expect(wrapper.className).toContain("pointer-events-none");
		expect(wrapper.className).toContain("transition-opacity");
		expect(wrapper.className).toContain("duration-200");
	});

	test("renders with full opacity when lastVersion is provided", () => {
		const { container } = render(
			<TimelineBar
				lastVersion={5}
				currentVersion={3}
				onVersionChange={() => {}}
			/>,
		);

		const wrapper = container.firstChild as HTMLElement;
		expect(wrapper.className).toContain("opacity-100");
		expect(wrapper.className).not.toContain("opacity-0");
	});

	test("jump-to-start button calls onVersionChange with 0", async () => {
		const user = userEvent.setup();
		let called = -1;

		render(
			<TimelineBar
				lastVersion={5}
				currentVersion={3}
				onVersionChange={(v) => {
					called = v;
				}}
			/>,
		);

		await user.click(screen.getByRole("button", { name: /start/i }));
		expect(called).toBe(0);
	});

	test("jump-to-end button calls onVersionChange with lastVersion", async () => {
		const user = userEvent.setup();
		let called = -1;

		render(
			<TimelineBar
				lastVersion={5}
				currentVersion={3}
				onVersionChange={(v) => {
					called = v;
				}}
			/>,
		);

		await user.click(screen.getByRole("button", { name: /end/i }));
		expect(called).toBe(5);
	});

	test("prev button decrements version", async () => {
		const user = userEvent.setup();
		let called = -1;

		render(
			<TimelineBar
				lastVersion={5}
				currentVersion={3}
				onVersionChange={(v) => {
					called = v;
				}}
			/>,
		);

		await user.click(screen.getByRole("button", { name: /prev/i }));
		expect(called).toBe(2);
	});

	test("next button increments version", async () => {
		const user = userEvent.setup();
		let called = -1;

		render(
			<TimelineBar
				lastVersion={5}
				currentVersion={3}
				onVersionChange={(v) => {
					called = v;
				}}
			/>,
		);

		await user.click(screen.getByRole("button", { name: /next/i }));
		expect(called).toBe(4);
	});

	test("play/pause toggles auto-advance", async () => {
		const user = userEvent.setup();
		const calls: number[] = [];

		render(
			<TimelineBar
				lastVersion={5}
				currentVersion={0}
				onVersionChange={(v) => calls.push(v)}
			/>,
		);

		await user.click(screen.getByRole("button", { name: /play/i }));
		expect(screen.getByRole("button", { name: /pause/i })).toBeDefined();

		await user.click(screen.getByRole("button", { name: /pause/i }));
		expect(screen.getByRole("button", { name: /play/i })).toBeDefined();
	});
});
