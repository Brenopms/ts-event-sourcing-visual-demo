import { useState } from "react";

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

type Props = {
	events: EventLogEntry[] | null;
	onJumpToVersion: (version: number) => void;
};

const EVENT_BADGES: Record<string, string> = {
	ItemCreated: "bg-gray-500/20 text-gray-400",
	ItemReceived: "bg-blue-500/20 text-blue-400",
	ItemStored: "bg-green-500/20 text-green-400",
	ItemPicked: "bg-yellow-500/20 text-yellow-400",
	ItemShipped: "bg-red-500/20 text-red-400",
	ItemDispatched: "bg-purple-500/20 text-purple-400",
	ItemReturned: "bg-orange-500/20 text-orange-400",
};

export function EventLog({ events, onJumpToVersion }: Props) {
	const [collapsed, setCollapsed] = useState(true);

	const visible = events !== null;

	return (
		<div
			className={`backdrop-blur-md bg-black/70 border border-slate-700/50 rounded-lg transition-opacity duration-200 ${
				visible ? "opacity-100" : "opacity-0 pointer-events-none"
			}`}
		>
			{visible && (
				<>
					<button
						type="button"
						className="w-full text-left px-3 py-1.5 text-xs text-slate-400 hover:text-slate-200 transition-colors flex items-center justify-between"
						onClick={() => setCollapsed((c) => !c)}
						aria-label={collapsed ? "Expand event log" : "Collapse event log"}
					>
						<span>Event Log ({events.length})</span>
						<span className="text-slate-500">
							{collapsed ? "\u25B6" : "\u25BC"}
						</span>
					</button>

					<div
						className={`max-h-48 overflow-y-auto border-t border-slate-700/30 ${
							collapsed ? "hidden" : ""
						}`}
					>
						<table className="w-full text-xs">
							<tbody>
								{events.map((event) => (
									<tr
										key={event.version}
										className="hover:bg-slate-800/30 cursor-pointer border-b border-slate-800/50 last:border-b-0"
										onClick={() => onJumpToVersion(event.version)}
										onKeyDown={(e) => {
											if (e.key === "Enter") onJumpToVersion(event.version);
										}}
									>
										<td className="px-2 py-1 text-slate-500 font-mono whitespace-nowrap">
											#{event.eventNumber}
										</td>
										<td className="px-2 py-1 whitespace-nowrap">
											<span
												className={`text-[10px] px-1.5 py-0.5 rounded ${
													EVENT_BADGES[event.type] ||
													"bg-slate-500/20 text-slate-400"
												}`}
											>
												{event.type}
											</span>
										</td>
										<td className="px-2 py-1 text-slate-400 font-mono">
											{event.payload}
										</td>
										<td className="px-2 py-1 text-slate-500 font-mono text-right">
											v={event.version}
										</td>
										<td className="px-2 py-1 text-slate-600 font-mono text-[10px] max-w-20 truncate">
											{event.streamId}
										</td>
										<td className="px-2 py-1 text-slate-600 font-mono text-[10px] max-w-16 truncate">
											{event.idempotencyKey.slice(0, 8)}
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
				</>
			)}
		</div>
	);
}
