import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";
import { CreateItemDialog } from "./CreateItemDialog";

describe("CreateItemDialog", () => {
	test("does not render when open is false", () => {
		render(
			<CreateItemDialog open={false} onClose={() => {}} onCreate={() => {}} />,
		);

		expect(screen.queryByText(/create item/i)).toBeNull();
	});

	test("renders SKU and quantity fields when open", async () => {
		render(
			<CreateItemDialog open={true} onClose={() => {}} onCreate={() => {}} />,
		);

		expect(screen.getByLabelText(/sku/i)).toBeDefined();
		expect(screen.getByLabelText(/quantity/i)).toBeDefined();
	});

	test("calls onCreate with SKU and quantity on submit", async () => {
		const user = userEvent.setup();
		let createdCommand: { sku: string; quantity: number } | null = null;

		render(
			<CreateItemDialog
				open={true}
				onClose={() => {}}
				onCreate={(sku, quantity) => {
					createdCommand = { sku, quantity };
				}}
			/>,
		);

		await user.type(screen.getByLabelText(/sku/i), "NEW-001");
		await user.clear(screen.getByLabelText(/quantity/i));
		await user.type(screen.getByLabelText(/quantity/i), "7");
		await user.click(screen.getByRole("button", { name: /create/i }));

		expect(createdCommand).toEqual({ sku: "NEW-001", quantity: 7 });
	});

	test("calls onClose when cancel is clicked", async () => {
		const user = userEvent.setup();
		let closed = false;

		render(
			<CreateItemDialog
				open={true}
				onClose={() => {
					closed = true;
				}}
				onCreate={() => {}}
			/>,
		);

		await user.click(screen.getByRole("button", { name: /cancel/i }));
		expect(closed).toBe(true);
	});

	test("shows error message when error prop is provided", () => {
		render(
			<CreateItemDialog
				open={true}
				onClose={() => {}}
				onCreate={() => {}}
				error="Item already exists"
			/>,
		);

		expect(screen.getByText(/item already exists/i)).toBeDefined();
	});

	test("does not call onCreate when SKU is empty", async () => {
		const user = userEvent.setup();
		let called = false;

		render(
			<CreateItemDialog
				open={true}
				onClose={() => {}}
				onCreate={() => {
					called = true;
				}}
			/>,
		);

		await user.click(screen.getByRole("button", { name: /create/i }));
		expect(called).toBe(false);
	});
});
