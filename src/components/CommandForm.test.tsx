import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";
import { CommandForm } from "./CommandForm";

describe("CommandForm", () => {
	test("shows Store option when item is in Receiving zone", () => {
		render(
			<CommandForm
				selectedSku="SKU-1"
				selectedZone="Receiving"
				onExecute={() => {}}
			/>,
		);

		const options = screen.getAllByRole("option");
		const values = options.map((o) => o.getAttribute("value"));
		expect(values).toContain("Store");
		expect(values).not.toContain("Receive");
		expect(values).not.toContain("Pick");
	});

	test("shows Pick and Return options when item is in Storage zone", () => {
		render(
			<CommandForm
				selectedSku="SKU-1"
				selectedZone="Storage"
				onExecute={() => {}}
			/>,
		);

		const options = screen.getAllByRole("option");
		const values = options.map((o) => o.getAttribute("value"));
		expect(values).toContain("Pick");
		expect(values).toContain("Return");
		expect(values).not.toContain("Receive");
	});

	test("shows Ship and Return options when item is in Picking zone", () => {
		render(
			<CommandForm
				selectedSku="SKU-1"
				selectedZone="Picking"
				onExecute={() => {}}
			/>,
		);

		const options = screen.getAllByRole("option");
		const values = options.map((o) => o.getAttribute("value"));
		expect(values).toContain("Ship");
		expect(values).toContain("Return");
	});

	test("shows dispatched message instead of dropdown when item is Dispatched", () => {
		render(
			<CommandForm
				selectedSku="SKU-1"
				selectedZone="Dispatched"
				onExecute={() => {}}
			/>,
		);

		expect(screen.getByText(/dispatched/i)).toBeDefined();
		expect(screen.queryByRole("combobox")).toBeNull();
	});

	test("renders invisible wrapper with transition classes when no item is selected", () => {
		const { container } = render(
			<CommandForm
				selectedSku={null}
				selectedZone={null}
				onExecute={() => {}}
			/>,
		);

		const wrapper = container.firstChild as HTMLElement;
		expect(wrapper).toBeDefined();
		expect(wrapper.className).toContain("opacity-0");
		expect(wrapper.className).toContain("pointer-events-none");
		expect(wrapper.className).toContain("transition-opacity");
		expect(wrapper.className).toContain("duration-200");
	});

	test("renders with full opacity when item is selected", () => {
		const { container } = render(
			<CommandForm
				selectedSku="SKU-1"
				selectedZone="Receiving"
				onExecute={() => {}}
			/>,
		);

		const wrapper = container.firstChild as HTMLElement;
		expect(wrapper.className).toContain("opacity-100");
		expect(wrapper.className).not.toContain("opacity-0");
	});

	test("reveals reason text field when Return command is selected", async () => {
		const user = userEvent.setup();

		render(
			<CommandForm
				selectedSku="SKU-1"
				selectedZone="Storage"
				onExecute={() => {}}
			/>,
		);

		expect(screen.queryByLabelText(/reason/i)).toBeNull();

		await user.selectOptions(screen.getByRole("combobox"), "Return");

		expect(screen.getByLabelText(/reason/i)).toBeDefined();
	});

	test("calls onExecute with command when Execute is clicked", async () => {
		const user = userEvent.setup();
		let executed: string | null = null;

		render(
			<CommandForm
				selectedSku="SKU-1"
				selectedZone="Receiving"
				onExecute={(cmd) => {
					executed = cmd;
				}}
			/>,
		);

		await user.selectOptions(screen.getByRole("combobox"), "Store");
		await user.click(screen.getByRole("button", { name: /execute/i }));

		expect(executed).toBe("Store");
	});

	test("displays error message when error prop is set", () => {
		render(
			<CommandForm
				selectedSku="SKU-1"
				selectedZone="Picking"
				onExecute={() => {}}
				error="Item must be picked before shipping"
			/>,
		);

		expect(
			screen.getByText(/item must be picked before shipping/i),
		).toBeDefined();
	});
});
