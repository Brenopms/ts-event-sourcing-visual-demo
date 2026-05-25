import { useCallback, useEffect, useRef, useState } from "react";

type Animation = {
	fromZone: string;
	toZone: string;
	progress: number;
};

export function useAnimation() {
	const [animations, setAnimations] = useState<Record<string, Animation>>({});
	const rafRef = useRef<number>(0);

	useEffect(() => {
		const tick = () => {
			setAnimations((prev) => {
				const next = { ...prev };
				let changed = false;
				for (const sku of Object.keys(next)) {
					const newProgress = next[sku].progress + 0.02;
					if (newProgress >= 1) {
						delete next[sku];
						changed = true;
					} else {
						next[sku] = { ...next[sku], progress: newProgress };
						changed = true;
					}
				}
				return changed ? next : prev;
			});
			rafRef.current = requestAnimationFrame(tick);
		};
		rafRef.current = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(rafRef.current);
	}, []);

	const startAnimation = useCallback(
		(sku: string, fromZone: string, toZone: string) => {
			setAnimations((prev) => ({
				...prev,
				[sku]: { fromZone, toZone, progress: 0 },
			}));
		},
		[],
	);

	return { animations, startAnimation } as const;
}
