import type { ItemLifecycle } from "../domain/types";

const ZONE_BADGES: Record<string, string> = {
	Receiving: "bg-blue-500/20 text-blue-400",
	Storage: "bg-green-500/20 text-green-400",
	Picking: "bg-yellow-500/20 text-yellow-400",
	ShippingDock: "bg-red-500/20 text-red-400",
	Dispatched: "bg-purple-500/20 text-purple-400",
};

type Props = {
	lifecycle: ItemLifecycle | null;
};

export function StatsPanel({ lifecycle }: Props) {
	const visible = lifecycle !== null;

	return (
		<div
			className={`backdrop-blur-md bg-black/70 border border-slate-700/50 rounded-lg p-3 w-48 transition-opacity duration-200 ${
				visible ? "opacity-100" : "opacity-0 pointer-events-none"
			}`}
		>
			{visible && (
				<>
					<div className="flex items-center justify-between mb-2">
						<span className="text-xs font-mono text-slate-300">
							{lifecycle.sku}
						</span>
						<span
							className={`text-[10px] px-1.5 py-0.5 rounded ${
								ZONE_BADGES[lifecycle.currentZone] ||
								"bg-slate-500/20 text-slate-400"
							}`}
						>
							{lifecycle.currentZone}
						</span>
					</div>

					<div className="text-[10px] text-slate-400 space-y-1">
						<div className="flex justify-between">
							<span>Returns</span>
							<span className="text-slate-300 font-mono">
								{lifecycle.returnCount}
							</span>
						</div>
						<div className="flex justify-between">
							<span>Events</span>
							<span className="text-slate-300 font-mono">
								{lifecycle.totalTime}
							</span>
						</div>
					</div>

					<div className="mt-2 border-t border-slate-700/30 pt-2">
						<p className="text-[10px] text-slate-500 mb-1">Zone History</p>
						<ul className="space-y-0.5">
							{lifecycle.zoneHistory.map((entry, i) => (
								<li
									key={`${entry.zone}-${entry.enteredAt}-${i}`}
									className="flex items-center justify-between text-[10px]"
								>
									<span
										className={`px-1.5 py-0.5 rounded ${
											ZONE_BADGES[entry.zone] ||
											"bg-slate-500/20 text-slate-400"
										}`}
									>
										{entry.zone}
									</span>
									<span className="text-slate-500 font-mono">
										v{entry.enteredAt}
									</span>
								</li>
							))}
						</ul>
					</div>
				</>
			)}
		</div>
	);
}
