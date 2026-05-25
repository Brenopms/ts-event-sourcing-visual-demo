import { describe, expect, test } from "vitest";
import { formatEventLogEntries } from "./event-formatting";

describe("formatEventLogEntries", () => {
	test("formats events with number, type, payload, and version", () => {
		const events = [
			{ type: "ItemCreated", version: 1, sku: "SKU-1", quantity: 5 },
			{ type: "ItemStored", version: 2, sku: "SKU-1", zone: "Storage" },
		];
		const streamId = "item-SKU-1";

		const entries = formatEventLogEntries(events, streamId);

		expect(entries).toHaveLength(2);
		expect(entries[0].eventNumber).toBe(1);
		expect(entries[0].type).toBe("ItemCreated");
		expect(entries[1].eventNumber).toBe(2);
		expect(entries[1].type).toBe("ItemStored");
		expect(entries[1].version).toBe(2);
		expect(entries[1].streamId).toBe(streamId);
	});

	test("stringifies payload without JSON braces", () => {
		const events = [
			{ type: "ItemCreated", version: 1, sku: "ABC", quantity: 5 },
		];

		const entries = formatEventLogEntries(events, "item-ABC");
		const payload = entries[0].payload;

		expect(payload).toContain("sku");
		expect(payload).toContain("ABC");
		expect(payload).not.toContain("{");
		expect(payload).not.toContain("}");
	});

	test("handles bigint values in payload", () => {
		const events = [
			{ type: "ItemCreated", version: 1, sku: "X", quantity: BigInt(5) },
		];

		const entries = formatEventLogEntries(
			events as Array<{ type: string; version: number }>,
			"item-X",
		);

		expect(entries[0].payload).toContain("5");
	});
});
