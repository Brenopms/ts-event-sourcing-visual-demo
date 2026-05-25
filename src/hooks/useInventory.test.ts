import { act, renderHook } from "@testing-library/react";
import { InMemoryEventStore } from "@ts-event-sourcing/core";
import { describe, expect, test } from "vitest";
import type { InventoryItemEvent } from "../domain/types";
import { useInventory } from "./useInventory";

function createStore() {
	return new InMemoryEventStore<InventoryItemEvent>();
}

describe("useInventory", () => {
	test("returns empty items and null selectedItem initially", () => {
		const store = createStore();
		const { result } = renderHook(() => useInventory(store));

		expect(result.current.items).toEqual([]);
		expect(result.current.selectedSku).toBeUndefined();
		expect(result.current.selectedItem).toBeNull();
		expect(result.current.lastVersion).toBeNull();
		expect(result.current.eventLog).toBeNull();
		expect(result.current.lifecycle).toBeNull();
	});

	test("selectItem sets selectedSku", () => {
		const store = createStore();
		const { result } = renderHook(() => useInventory(store));

		act(() => result.current.selectItem("SKU-1"));

		expect(result.current.selectedSku).toBe("SKU-1");
	});

	test("createItem returns ok and appends item to list", async () => {
		const store = createStore();
		const { result } = renderHook(() => useInventory(store));

		let createResult: Awaited<ReturnType<typeof result.current.createItem>>;
		await act(async () => {
			createResult = await result.current.createItem("SKU-1", 5);
		});

		expect(createResult!.ok).toBe(true);
		expect(result.current.items).toHaveLength(1);
		expect(result.current.items[0].sku).toBe("SKU-1");
		expect(result.current.items[0].zone).toBe("Receiving");
	});

	test("createItem returns error when item already exists", async () => {
		const store = createStore();
		const { result } = renderHook(() => useInventory(store));

		await act(async () => {
			await result.current.createItem("SKU-1", 5);
		});

		let createResult: Awaited<ReturnType<typeof result.current.createItem>>;
		await act(async () => {
			createResult = await result.current.createItem("SKU-1", 3);
		});

		expect(createResult!.ok).toBe(false);
		expect((createResult! as { ok: false; error: string }).error).toBe(
			"Item already exists",
		);
	});

	test("selectedItem is derived from items + selectedSku", async () => {
		const store = createStore();
		const { result } = renderHook(() => useInventory(store));

		await act(async () => {
			await result.current.createItem("SKU-1", 5);
		});
		act(() => result.current.selectItem("SKU-1"));

		expect(result.current.selectedItem).not.toBeNull();
		expect(result.current.selectedItem!.sku).toBe("SKU-1");
		expect(result.current.selectedItem!.zone).toBe("Receiving");
	});

	test("executeCommand returns ok and updates item zone", async () => {
		const store = createStore();
		const { result } = renderHook(() => useInventory(store));

		await act(async () => {
			await result.current.createItem("SKU-1", 5);
		});
		act(() => result.current.selectItem("SKU-1"));

		let execResult: Awaited<ReturnType<typeof result.current.executeCommand>>;
		await act(async () => {
			execResult = await result.current.executeCommand("Store");
		});

		expect(execResult!.ok).toBe(true);
		expect(
			(execResult! as { ok: true; fromZone: string; toZone: string }).fromZone,
		).toBe("Receiving");
		expect(
			(execResult! as { ok: true; fromZone: string; toZone: string }).toZone,
		).toBe("Storage");
		expect(result.current.items[0].zone).toBe("Storage");
	});

	test("executeCommand returns error on domain violation", async () => {
		const store = createStore();
		const { result } = renderHook(() => useInventory(store));

		await act(async () => {
			await result.current.createItem("SKU-1", 5);
		});
		act(() => result.current.selectItem("SKU-1"));

		// Ship requires Picking, item is in Receiving
		let execResult: Awaited<ReturnType<typeof result.current.executeCommand>>;
		await act(async () => {
			execResult = await result.current.executeCommand("Ship");
		});

		expect(execResult!.ok).toBe(false);
		expect((execResult! as { ok: false; error: string }).error).toContain(
			"must be picked",
		);
	});

	test("refreshUI loads event log and lifecycle for selected item", async () => {
		const store = createStore();
		const { result } = renderHook(() => useInventory(store));

		await act(async () => {
			await result.current.createItem("SKU-1", 5);
		});
		act(() => result.current.selectItem("SKU-1"));

		await act(async () => {
			await result.current.refreshUI();
		});

		expect(result.current.lastVersion).toBeGreaterThan(0);
		expect(result.current.eventLog).not.toBeNull();
		expect(result.current.eventLog!.length).toBeGreaterThan(0);
		expect(result.current.lifecycle).not.toBeNull();
	});

	test("clears event data when selectedSku is unset", async () => {
		const store = createStore();
		const { result } = renderHook(() => useInventory(store));

		await act(async () => {
			await result.current.createItem("SKU-1", 5);
		});
		act(() => result.current.selectItem("SKU-1"));

		await act(async () => {
			await result.current.refreshUI();
		});
		expect(result.current.lastVersion).not.toBeNull();

		act(() => result.current.selectItem(undefined as unknown as string));

		await act(async () => {
			await result.current.refreshUI();
		});
		expect(result.current.lastVersion).toBeNull();
		expect(result.current.eventLog).toBeNull();
		expect(result.current.lifecycle).toBeNull();
	});
});
