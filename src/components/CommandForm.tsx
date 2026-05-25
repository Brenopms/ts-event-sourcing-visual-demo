import { useEffect, useState } from "react";
import type { Zone } from "../domain/types";
import { ZONE_TRANSITIONS } from "../domain/zone-transitions";

const ZONE_COMMANDS: Record<Zone, string[]> = {
	Receiving: ZONE_TRANSITIONS.Receiving.map((t) => t.command),
	Storage: ZONE_TRANSITIONS.Storage.map((t) => t.command),
	Picking: ZONE_TRANSITIONS.Picking.map((t) => t.command),
	ShippingDock: ZONE_TRANSITIONS.ShippingDock.map((t) => t.command),
	Dispatched: ZONE_TRANSITIONS.Dispatched.map((t) => t.command),
};

type Props = {
	selectedSku: string | null;
	selectedZone: Zone | null;
	onExecute: (command: string) => void;
	error?: string;
};

export function CommandForm({
	selectedSku,
	selectedZone,
	onExecute,
	error,
}: Props) {
	const [selectedCommand, setSelectedCommand] = useState("");
	const [reason, setReason] = useState("");

	// biome-ignore lint/correctness/useExhaustiveDependencies: breaks behavior when selecting comands
	useEffect(() => {
		setSelectedCommand("");
		setReason("");
	}, [selectedSku, selectedZone]);

	const visible = selectedSku !== null && selectedZone !== null;
	const commands = visible ? ZONE_COMMANDS[selectedZone] : [];
	const dispatched = visible && commands.length === 0;

	return (
		<div
			className={`backdrop-blur-md bg-black/70 border border-slate-700/50 rounded-lg p-3 transition-opacity duration-200 ${
				visible ? "opacity-100" : "opacity-0 pointer-events-none"
			}`}
		>
			{dispatched && (
				<p className="text-xs text-slate-400">
					<span className="font-mono text-slate-300">{selectedSku}</span> is
					dispatched
				</p>
			)}
			{visible && !dispatched && (
				<>
					<div className="flex items-center gap-2 flex-wrap">
						<span className="text-xs font-mono text-slate-300">
							{selectedSku}
						</span>

						<select
							className="px-2 py-1 text-xs bg-slate-800 border border-slate-600 rounded text-slate-200 focus:outline-none focus:border-blue-500"
							value={selectedCommand}
							onChange={(e) => setSelectedCommand(e.target.value)}
						>
							<option value="" disabled>
								Select command…
							</option>
							{commands.map((cmd) => (
								<option key={cmd} value={cmd}>
									{cmd}
								</option>
							))}
						</select>

						<button
							type="button"
							className="px-3 py-1 text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white rounded transition-colors disabled:opacity-40"
							disabled={selectedCommand === ""}
							onClick={() => onExecute(selectedCommand)}
						>
							Execute
						</button>
					</div>

					{selectedCommand === "Return" && (
						<div className="mt-2">
							<label
								htmlFor="reason-input"
								className="block text-[11px] text-slate-400 mb-1"
							>
								Reason
							</label>
							<input
								id="reason-input"
								type="text"
								className="w-full px-2 py-1 text-xs bg-slate-800 border border-slate-600 rounded text-slate-200 focus:outline-none focus:border-blue-500"
								value={reason}
								onChange={(e) => setReason(e.target.value)}
								placeholder="e.g. Damaged"
							/>
						</div>
					)}

					{error && (
						<p className="mt-2 text-xs text-red-400 bg-red-500/10 border border-red-500/30 px-2 py-1 rounded">
							{error}
						</p>
					)}
				</>
			)}
		</div>
	);
}
