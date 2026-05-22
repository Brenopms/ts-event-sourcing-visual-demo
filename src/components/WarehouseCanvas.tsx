import { useCallback, useEffect, useRef } from "react";
import type { RenderItem } from "../render/warehouse-renderer";
import {
	computeItemPositions,
	drawItems,
	drawStaticMap,
} from "../render/warehouse-renderer";

type Props = {
	items: RenderItem[];
	onAnimationComplete?: (sku: string) => void;
};

export function WarehouseCanvas({ items, onAnimationComplete }: Props) {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const rafRef = useRef<number>(0);
	const itemsRef = useRef(items);
	const onCompleteRef = useRef(onAnimationComplete);

	itemsRef.current = items;
	onCompleteRef.current = onAnimationComplete;

	const render = useCallback(() => {
		const canvas = canvasRef.current;
		if (!canvas) {
			rafRef.current = requestAnimationFrame(render);
			return;
		}

		const ctx = canvas.getContext("2d");
		if (!ctx) {
			rafRef.current = requestAnimationFrame(render);
			return;
		}

		const dpr = window.devicePixelRatio || 1;
		const rect = canvas.getBoundingClientRect();
		canvas.width = rect.width * dpr;
		canvas.height = rect.height * dpr;
		ctx.scale(dpr, dpr);

		const width = Math.floor(rect.width);
		const height = Math.floor(rect.height);

		const layout = drawStaticMap({ ctx, width, height });

		const currentItems = itemsRef.current;

		if (currentItems.length > 0) {
			const itemPositions = computeItemPositions(layout, currentItems);
			drawItems(ctx, itemPositions);

			// Check for completed animations
			for (const item of currentItems) {
				if (item.animation && item.animation.progress >= 1) {
					onCompleteRef.current?.(item.sku);
				}
			}
		}

		rafRef.current = requestAnimationFrame(render);
	}, []);

	useEffect(() => {
		rafRef.current = requestAnimationFrame(render);

		return () => {
			cancelAnimationFrame(rafRef.current);
		};
	}, [render]);

	return <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />;
}
