import { render } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import App from "./App";

function getPanelContainer(container: HTMLElement, text: string) {
	const buttons = Array.from(
		container.querySelectorAll("button, [role=button]"),
	);
	const scenarioBtn = buttons.find((el) => el.textContent?.includes(text));
	return scenarioBtn?.closest("[class*='absolute']") as HTMLElement | null;
}

describe("App layout", () => {
	test("ScenarioButtons sit at bottom edge when no item selected", () => {
		const { container } = render(<App />);

		const parent = getPanelContainer(container, "Happy Path");
		expect(parent).toBeDefined();
		const classes = parent!.className.split(/\s+/);
		expect(classes).toContain("bottom-2");
	});

	test("ScenarioButtons has z-30 layering", () => {
		const { container } = render(<App />);

		const parent = getPanelContainer(container, "Happy Path");
		expect(parent?.className).toContain("z-30");
	});

	test("TimelineBar has independent z-10 container", () => {
		const { container } = render(<App />);

		const wrappers = container.querySelectorAll(
			"[class*='absolute'][class*='bottom-2']",
		);
		let found = false;
		for (const w of Array.from(wrappers)) {
			const el = w as HTMLElement;
			if (
				el.className.includes("z-10") &&
				el.className.includes("left-4") &&
				el.className.includes("right-4")
			) {
				found = true;
				break;
			}
		}
		expect(found).toBe(true);
	});

	test("EventLog container has z-40 to sit above other panels when expanded", () => {
		const { container } = render(<App />);

		const wrappers = container.querySelectorAll(
			"[class*='absolute'][class*='z-40']",
		);
		let found = false;
		for (const w of Array.from(wrappers)) {
			const el = w as HTMLElement;
			if (
				el.className.includes("bottom-12") &&
				el.className.includes("left-4") &&
				el.className.includes("right-4")
			) {
				found = true;
				break;
			}
		}
		expect(found).toBe(true);
	});

	test("CommandForm always renders in DOM", () => {
		const { container } = render(<App />);

		const wrappers = container.querySelectorAll(
			"[class*='absolute'][class*='z-30']",
		);
		let found = false;
		for (const w of Array.from(wrappers)) {
			const el = w as HTMLElement;
			if (
				el.className.includes("bottom-24") &&
				el.className.includes("left-4")
			) {
				found = true;
				break;
			}
		}
		expect(found).toBe(true);
	});
});
