import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";
import type { RenderItem } from "../render/warehouse-renderer";
import { ItemSidebar } from "./ItemSidebar";

describe("ItemSidebar", () => {
	test("renders empty state when no items exist", () => {
		render(
			<ItemSidebar
				items={[]}
				onCreateItem={() => {}}
				onSelectItem={() => {}}
			/>,
		);

		expect(screen.getByText(/no items/i)).toBeDefined();
	});

	test("renders items in the list with SKU and zone badge", () => {
		const items: RenderItem[] = [
			{ sku: "ABC-001", zone: "Receiving" },
			{ sku: "XYZ-002", zone: "Storage" },
		];

		render(
			<ItemSidebar
				items={items}
				onCreateItem={() => {}}
				onSelectItem={() => {}}
			/>,
		);

		expect(screen.getByText("ABC-001")).toBeDefined();
		expect(screen.getByText("XYZ-002")).toBeDefined();
		expect(screen.getByText("Receiving")).toBeDefined();
		expect(screen.getByText("Storage")).toBeDefined();
	});

	test('has a "+ New Item" button', () => {
		render(
			<ItemSidebar
				items={[]}
				onCreateItem={() => {}}
				onSelectItem={() => {}}
			/>,
		);

		expect(screen.getByText(/new item/i)).toBeDefined();
	});

	test("calls onSelectItem when an item row is clicked", async () => {
		const user = userEvent.setup();
		let selectedSku = "";

		const items: RenderItem[] = [{ sku: "SKU-1", zone: "Picking" }];

		render(
			<ItemSidebar
				items={items}
				onCreateItem={() => {}}
				onSelectItem={(sku) => {
					selectedSku = sku;
				}}
			/>,
		);

		await user.click(screen.getByText("SKU-1"));
		expect(selectedSku).toBe("SKU-1");
	});

	test("calls onCreateItem when + New Item is clicked", async () => {
		const user = userEvent.setup();
		let called = false;

		render(
			<ItemSidebar
				items={[]}
				onCreateItem={() => {
					called = true;
				}}
				onSelectItem={() => {}}
			/>,
		);

		await user.click(screen.getByText(/new item/i));
		expect(called).toBe(true);
	});
});
