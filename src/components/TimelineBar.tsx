import { useCallback, useEffect, useRef, useState } from "react";

type Props = {
	lastVersion: number | null;
	currentVersion: number;
	onVersionChange: (version: number) => void;
};

export function TimelineBar({
	lastVersion,
	currentVersion,
	onVersionChange,
}: Props) {
	const [playing, setPlaying] = useState(false);
	const intervalRef = useRef<ReturnType<typeof setInterval>>(undefined);

	const advance = useCallback(() => {
		onVersionChange(
			currentVersion >= (lastVersion ?? 0) ? 0 : currentVersion + 1,
		);
	}, [currentVersion, lastVersion, onVersionChange]);

	useEffect(() => {
		if (playing) {
			intervalRef.current = setInterval(advance, 1000);
		}
		return () => {
			if (intervalRef.current) clearInterval(intervalRef.current);
		};
	}, [playing, advance]);

	const visible = lastVersion !== null;

	return (
		<div
			className={`backdrop-blur-md bg-black/70 border border-slate-700/50 rounded-lg p-2 transition-opacity duration-200 ${
				visible ? "opacity-100" : "opacity-0 pointer-events-none"
			}`}
		>
			{visible && (
				<div className="flex items-center gap-2">
					<button
						type="button"
						className="px-1.5 py-1 text-xs text-slate-400 hover:text-slate-200 transition-colors font-mono"
						onClick={() => onVersionChange(0)}
						aria-label="Jump to start"
					>
						{"\u25C0\u25C0"}
					</button>

					<button
						type="button"
						className="px-1.5 py-1 text-xs text-slate-400 hover:text-slate-200 transition-colors font-mono"
						onClick={() => onVersionChange(Math.max(0, currentVersion - 1))}
						aria-label="Prev"
					>
						{"\u25C0"}
					</button>

					<button
						type="button"
						className="px-1.5 py-1 text-xs text-slate-400 hover:text-slate-200 transition-colors"
						onClick={() => setPlaying((p) => !p)}
						aria-label={playing ? "Pause" : "Play"}
					>
						{playing ? "\u23F8" : "\u25B6"}
					</button>

					<input
						type="range"
						min={0}
						max={lastVersion!}
						value={currentVersion}
						onChange={(e) => onVersionChange(Number(e.target.value))}
						className="flex-1 h-1 accent-blue-500 cursor-pointer"
					/>

					<button
						type="button"
						className="px-1.5 py-1 text-xs text-slate-400 hover:text-slate-200 transition-colors font-mono"
						onClick={() =>
							onVersionChange(Math.min(lastVersion!, currentVersion + 1))
						}
						aria-label="Next"
					>
						{"\u25B6"}
					</button>

					<button
						type="button"
						className="px-1.5 py-1 text-xs text-slate-400 hover:text-slate-200 transition-colors font-mono"
						onClick={() => onVersionChange(lastVersion!)}
						aria-label="Jump to end"
					>
						{"\u25B6\u25B6"}
					</button>

					<span className="text-xs text-slate-400 font-mono whitespace-nowrap">
						v={currentVersion} / {lastVersion}
					</span>
				</div>
			)}
		</div>
	);
}
