import { useEffect, useRef } from "react";
import type { RenderItem } from "../render/warehouse-renderer";
import {
	computeItemPositions,
	drawItems,
	drawStaticMap,
} from "../render/warehouse-renderer";

type Props = {
	items: RenderItem[];
};

export function WarehouseCanvas({ items }: Props) {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const rafRef = useRef<number>(0);

	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;

		const ctx = canvas.getContext("2d");
		if (!ctx) return;

		const render = () => {
			const dpr = window.devicePixelRatio || 1;
			const rect = canvas.getBoundingClientRect();
			canvas.width = rect.width * dpr;
			canvas.height = rect.height * dpr;
			ctx.scale(dpr, dpr);

			const width = Math.floor(rect.width);
			const height = Math.floor(rect.height);

			const layout = drawStaticMap({ ctx, width, height });

			if (items.length > 0) {
				const itemPositions = computeItemPositions(layout, items);
				drawItems(ctx, itemPositions);
			}

			rafRef.current = requestAnimationFrame(render);
		};

		render();

		return () => {
			cancelAnimationFrame(rafRef.current);
		};
	}, [items]);

	return <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />;
}
