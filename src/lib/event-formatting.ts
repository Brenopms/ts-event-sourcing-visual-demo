export type EventLogEntry = {
	eventNumber: number;
	type: string;
	payload: string;
	version: number;
	streamId: string;
	idempotencyKey: string;
};

export function formatEventLogEntries(
	events: { type: string; version: number }[],
	streamId: string,
): EventLogEntry[] {
	return events.map((event, i) => ({
		eventNumber: i + 1,
		type: event.type,
		payload: JSON.stringify(event, (_k, v) =>
			typeof v === "bigint" ? v.toString() : v,
		)
			.replace(/[{}"]/g, "")
			.replace(/,/g, " "),
		version: event.version,
		streamId,
		idempotencyKey: "…",
	}));
}
