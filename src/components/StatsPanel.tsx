import type { ItemLifecycle } from "../domain/types";
import { ZONE_BADGES } from "../render/zone-styles";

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
								ZONE_BADGES[lifecycle.currentZone]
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
											ZONE_BADGES[entry.zone]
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
