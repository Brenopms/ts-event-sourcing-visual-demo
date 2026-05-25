import { act, renderHook } from "@testing-library/react";
import { InMemoryEventStore } from "@ts-event-sourcing/core";
import { describe, expect, test } from "vitest";
import type { InventoryItemEvent } from "../domain/types";
import { useInventory } from "./useInventory";
import { useReplay } from "./useReplay";

function createStore() {
	return new InMemoryEventStore<InventoryItemEvent>();
}

describe("useReplay", () => {
	test("returns null values initially", () => {
		const store = createStore();
		const { result: inv } = renderHook(() => useInventory(store));
		const { result } = renderHook(() =>
			useReplay(store, inv.current.items, inv.current.selectedItem),
		);

		expect(result.current.replayVersion).toBeNull();
		expect(result.current.replayItems).toBeNull();
		expect(result.current.replayLifecycle).toBeNull();
	});

	test("jumpToVersion(0) sets replay items to Receiving zone", async () => {
		const store = createStore();
		const { result: inv } = renderHook(() => useInventory(store));

		await act(async () => {
			await inv.current.createItem("SKU-1", 5);
		});
		act(() => inv.current.selectItem("SKU-1"));

		const { result } = renderHook(() =>
			useReplay(store, inv.current.items, inv.current.selectedItem),
		);

		await act(async () => {
			await result.current.jumpToVersion(0);
		});

		expect(result.current.replayVersion).toBe(0);
		expect(result.current.replayItems).not.toBeNull();
		expect(result.current.replayItems![0].zone).toBe("Receiving");
	});

	test("jumpToVersion loads historical state from store", async () => {
		const store = createStore();
		const { result: inv } = renderHook(() => useInventory(store));

		await act(async () => {
			await inv.current.createItem("SKU-1", 5);
		});
		act(() => inv.current.selectItem("SKU-1"));

		await act(async () => {
			await inv.current.executeCommand("Store");
		});

		const lastVersion = inv.current.lastVersion!;

		const { result } = renderHook(() =>
			useReplay(store, inv.current.items, inv.current.selectedItem),
		);

		await act(async () => {
			await result.current.jumpToVersion(lastVersion - 1);
		});

		expect(result.current.replayVersion).toBe(lastVersion - 1);
		expect(result.current.replayItems).not.toBeNull();
	});

	test("jumpToVersion to latest resets replay to null", async () => {
		const store = createStore();
		const { result: inv } = renderHook(() => useInventory(store));

		await act(async () => {
			await inv.current.createItem("SKU-1", 5);
		});
		act(() => inv.current.selectItem("SKU-1"));

		await act(async () => {
			await inv.current.executeCommand("Store");
		});

		const lastVersion = inv.current.lastVersion!;

		const { result } = renderHook(() =>
			useReplay(store, inv.current.items, inv.current.selectedItem),
		);

		// First go to a historical version
		await act(async () => {
			await result.current.jumpToVersion(lastVersion - 1);
		});
		expect(result.current.replayItems).not.toBeNull();

		// Then go to latest
		await act(async () => {
			await result.current.jumpToVersion(lastVersion);
		});

		expect(result.current.replayItems).toBeNull();
		expect(result.current.replayLifecycle).toBeNull();
	});
});
