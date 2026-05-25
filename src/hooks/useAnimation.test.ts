import { act, renderHook } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { useAnimation } from "./useAnimation";

describe("useAnimation", () => {
	test("returns empty animations initially", () => {
		const { result } = renderHook(() => useAnimation());

		expect(result.current.animations).toEqual({});
	});

	test("startAnimation adds an entry at progress 0", () => {
		const { result } = renderHook(() => useAnimation());

		act(() => {
			result.current.startAnimation("SKU-1", "Receiving", "Storage");
		});

		const anim = result.current.animations["SKU-1"];
		expect(anim).toBeDefined();
		expect(anim.fromZone).toBe("Receiving");
		expect(anim.toZone).toBe("Storage");
		expect(anim.progress).toBe(0);
	});

	test("animation progress increases over time via rAF", async () => {
		const { result } = renderHook(() => useAnimation());

		act(() => {
			result.current.startAnimation("SKU-1", "Receiving", "Storage");
		});

		// Wait for a few animation frames to tick
		await act(async () => {
			await new Promise((r) => setTimeout(r, 100));
		});

		const anim = result.current.animations["SKU-1"];
		expect(anim).toBeDefined();
		expect(anim.progress).toBeGreaterThan(0);
	});
});
