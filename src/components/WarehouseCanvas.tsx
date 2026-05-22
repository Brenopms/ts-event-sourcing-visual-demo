import { useEffect, useRef } from "react";
import { drawStaticMap } from "../render/warehouse-renderer";

export function WarehouseCanvas() {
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

			drawStaticMap({
				ctx,
				width: Math.floor(rect.width),
				height: Math.floor(rect.height),
			});

			rafRef.current = requestAnimationFrame(render);
		};

		render();

		return () => {
			cancelAnimationFrame(rafRef.current);
		};
	}, []);

	return <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />;
}
