import { render } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { WarehouseCanvas } from "./WarehouseCanvas";

describe("WarehouseCanvas", () => {
	test("renders a canvas element", () => {
		const { container } = render(<WarehouseCanvas items={[]} />);
		const canvas = container.querySelector("canvas");
		expect(canvas).not.toBeNull();
	});

	test("canvas has the correct CSS classes for full-viewport rendering", () => {
		const { container } = render(<WarehouseCanvas items={[]} />);
		const canvas = container.querySelector("canvas");
		expect(canvas).not.toBeNull();
		expect(canvas?.className).toContain("absolute");
		expect(canvas?.className).toContain("inset-0");
	});
});
