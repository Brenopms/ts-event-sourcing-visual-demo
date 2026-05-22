import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { ScenarioButtons } from "./ScenarioButtons";

describe("ScenarioButtons", () => {
	test("renders 4 scenario buttons", () => {
		render(<ScenarioButtons running={false} onRunScenario={() => {}} />);

		expect(screen.getByText("Happy Path")).toBeDefined();
		expect(screen.getByText("Return Scenario")).toBeDefined();
		expect(screen.getByText("Error Demo")).toBeDefined();
		expect(screen.getByText("Bulk Activity")).toBeDefined();
	});

	test("buttons are disabled when running is true", () => {
		render(
			<ScenarioButtons
				running={true}
				currentStep="Storing..."
				onRunScenario={() => {}}
			/>,
		);

		const buttons = screen.getAllByRole("button");
		for (const button of buttons) {
			expect(button.hasAttribute("disabled")).toBe(true);
		}
	});

	test("shows current step when running", () => {
		render(
			<ScenarioButtons
				running={true}
				currentStep="Step 3/5: Storing..."
				onRunScenario={() => {}}
			/>,
		);

		expect(screen.getByText("Step 3/5: Storing...")).toBeDefined();
	});

	test("calls onRunScenario with scenario name when clicked", () => {
		let called = "";

		render(
			<ScenarioButtons
				running={false}
				onRunScenario={(name) => {
					called = name;
				}}
			/>,
		);

		screen.getByText("Happy Path").click();
		expect(called).toBe("happy-path");
	});
});
