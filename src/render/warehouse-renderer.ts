import type { Zone } from "../domain/types";

export type ZoneRect = {
	id: string;
	x: number;
	y: number;
	w: number;
	h: number;
	color: string;
};

export type PathConnection = {
	type: "forward" | "return";
	fromZone: string;
	toZone: string;
	from: { x: number; y: number };
	to: { x: number; y: number };
	color: string;
};

export type RenderItem = {
	sku: string;
	zone: Zone;
	animation?: {
		fromZone: string;
		toZone: string;
		progress: number;
	};
};

export type ItemPosition = {
	sku: string;
	zone: string;
	x: number;
	y: number;
};

export type ZoneLayout = {
	zones: ZoneRect[];
};

const ZONE_COLORS: Record<Zone, string> = {
	Receiving: "#60a5fa",
	Storage: "#34d399",
	Picking: "#fbbf24",
	ShippingDock: "#f87171",
	Dispatched: "#c084fc",
};

export function computeZoneLayout(
	canvasWidth: number,
	canvasHeight: number,
): ZoneLayout {
	const padX = canvasWidth * 0.02;
	const padY = canvasHeight * 0.02;
	const gap = canvasWidth * 0.03;

	const receivingW = canvasWidth * 0.12;
	const receivingH = canvasHeight * 0.42;

	const storageW = canvasWidth * 0.2;
	const storageH = canvasHeight * 0.42;

	const pickingW = canvasWidth * 0.2;
	const pickingH = canvasHeight * 0.42;

	const shippingW = canvasWidth * 0.15;
	const shippingH = canvasHeight * 0.42;

	const dispatchedW = canvasWidth * 0.12;
	const dispatchedH = canvasHeight * 0.42;

	const receivingX = padX;
	const receivingY = padY;

	const storageX = receivingX + receivingW + gap;
	const storageY = padY;

	const pickingX = storageX;
	const pickingY = canvasHeight - padY - pickingH;

	const shippingX = pickingX + pickingW + gap;
	const shippingY = pickingY;

	const dispatchedX = shippingX + shippingW + gap;
	const dispatchedY = padY;

	return {
		zones: [
			{
				id: "Receiving",
				x: receivingX,
				y: receivingY,
				w: receivingW,
				h: receivingH,
				color: ZONE_COLORS.Receiving,
			},
			{
				id: "Storage",
				x: storageX,
				y: storageY,
				w: storageW,
				h: storageH,
				color: ZONE_COLORS.Storage,
			},
			{
				id: "Picking",
				x: pickingX,
				y: pickingY,
				w: pickingW,
				h: pickingH,
				color: ZONE_COLORS.Picking,
			},
			{
				id: "ShippingDock",
				x: shippingX,
				y: shippingY,
				w: shippingW,
				h: shippingH,
				color: ZONE_COLORS.ShippingDock,
			},
			{
				id: "Dispatched",
				x: dispatchedX,
				y: dispatchedY,
				w: dispatchedW,
				h: dispatchedH,
				color: ZONE_COLORS.Dispatched,
			},
		],
	};
}

const RETURN_COLOR = "#f97316";

export function computePaths(layout: ZoneLayout): PathConnection[] {
	const byId = Object.fromEntries(layout.zones.map((z) => [z.id, z]));
	const r = byId.Receiving;
	const s = byId.Storage;
	const p = byId.Picking;
	const sh = byId.ShippingDock;
	const d = byId.Dispatched;

	return [
		{
			type: "forward",
			fromZone: "Receiving",
			toZone: "Storage",
			from: { x: r.x + r.w, y: r.y + r.h * 0.5 },
			to: { x: s.x, y: s.y + s.h * 0.5 },
			color: ZONE_COLORS.Receiving,
		},
		{
			type: "forward",
			fromZone: "Storage",
			toZone: "Picking",
			from: { x: s.x + s.w * 0.5, y: s.y + s.h },
			to: { x: p.x + p.w * 0.5, y: p.y },
			color: ZONE_COLORS.Storage,
		},
		{
			type: "forward",
			fromZone: "Picking",
			toZone: "ShippingDock",
			from: { x: p.x + p.w, y: p.y + p.h * 0.5 },
			to: { x: sh.x, y: sh.y + sh.h * 0.5 },
			color: ZONE_COLORS.Picking,
		},
		{
			type: "forward",
			fromZone: "ShippingDock",
			toZone: "Dispatched",
			from: { x: sh.x + sh.w * 0.5, y: sh.y },
			to: { x: d.x + d.w * 0.5, y: d.y + d.h },
			color: ZONE_COLORS.ShippingDock,
		},
		{
			type: "return",
			fromZone: "Picking",
			toZone: "Storage",
			from: { x: p.x + p.w * 0.3, y: p.y },
			to: { x: s.x + s.w * 0.3, y: s.y + s.h },
			color: RETURN_COLOR,
		},
	];
}

export type DrawParams = {
	ctx: CanvasRenderingContext2D;
	width: number;
	height: number;
};

export function drawStaticMap({ ctx, width, height }: DrawParams): ZoneLayout {
	const layout = computeZoneLayout(width, height);
	const paths = computePaths(layout);

	// Background
	ctx.fillStyle = "#0a1628";
	ctx.fillRect(0, 0, width, height);

	// Grid floor tiles
	ctx.strokeStyle = "#1e3a5f";
	ctx.lineWidth = 0.5;
	for (let x = 0; x < width; x += 28) {
		ctx.beginPath();
		ctx.moveTo(x, 0);
		ctx.lineTo(x, height);
		ctx.stroke();
	}
	for (let y = 0; y < height; y += 28) {
		ctx.beginPath();
		ctx.moveTo(0, y);
		ctx.lineTo(width, y);
		ctx.stroke();
	}

	// Zones
	for (const zone of layout.zones) {
		ctx.fillStyle = `${zone.color}15`;
		ctx.fillRect(zone.x, zone.y, zone.w, zone.h);
		ctx.strokeStyle = zone.color;
		ctx.lineWidth = 1.5;
		ctx.strokeRect(zone.x, zone.y, zone.w, zone.h);

		// Label
		ctx.fillStyle = zone.color;
		ctx.font = '11px "Courier New"';
		ctx.textAlign = "center";
		ctx.textBaseline = "middle";
		ctx.fillText(zone.id, zone.x + zone.w / 2, zone.y + zone.h / 2);
	}

	// Paths
	for (const path of paths) {
		ctx.strokeStyle = path.color;
		ctx.lineWidth = 2;
		ctx.setLineDash(path.type === "return" ? [4, 6] : [8, 4]);
		ctx.beginPath();
		ctx.moveTo(path.from.x, path.from.y);
		ctx.lineTo(path.to.x, path.to.y);
		ctx.stroke();
	}
	ctx.setLineDash([]);

	// Door gaps
	for (const path of paths) {
		drawDoorGap(ctx, path.from, path.to);
		drawDoorGap(ctx, path.to, path.from);
	}

	// Arrows
	for (const path of paths) {
		if (path.type === "forward") {
			drawArrow(ctx, path.from, path.to, path.color);
		}
	}
	// Return arrow
	const returnPath = paths.find((p) => p.type === "return");
	if (returnPath) {
		drawArrow(ctx, returnPath.from, returnPath.to, returnPath.color);
	}

	return layout;
}

function drawDoorGap(
	ctx: CanvasRenderingContext2D,
	p1: { x: number; y: number },
	p2: { x: number; y: number },
) {
	const dx = p2.x - p1.x;
	const dy = p2.y - p1.y;
	const len = Math.sqrt(dx * dx + dy * dy);
	if (len === 0) return;
	const nx = dx / len;
	const ny = dy / len;
	const gapSize = 12;

	ctx.fillStyle = "#0a1628";
	ctx.beginPath();
	ctx.arc(
		p1.x + nx * gapSize * 0.3,
		p1.y + ny * gapSize * 0.3,
		gapSize,
		0,
		Math.PI * 2,
	);
	ctx.fill();
}

function drawArrow(
	ctx: CanvasRenderingContext2D,
	from: { x: number; y: number },
	to: { x: number; y: number },
	color: string,
) {
	const midX = (from.x + to.x) / 2;
	const midY = (from.y + to.y) / 2;
	const angle = Math.atan2(to.y - from.y, to.x - from.x);
	const sz = 6;

	ctx.save();
	ctx.translate(midX, midY);
	ctx.rotate(angle);
	ctx.fillStyle = color;
	ctx.beginPath();
	ctx.moveTo(sz, 0);
	ctx.lineTo(-sz, -sz / 2);
	ctx.lineTo(-sz, sz / 2);
	ctx.closePath();
	ctx.fill();
	ctx.restore();
}

export function computeItemPositions(
	layout: ZoneLayout,
	items: RenderItem[],
): ItemPosition[] {
	const byId = Object.fromEntries(layout.zones.map((z) => [z.id, z]));

	const positions: ItemPosition[] = [];
	const zoneCounts: Record<string, number> = {};

	for (const item of items) {
		if (item.animation) {
			const fromZone = byId[item.animation.fromZone];
			const toZone = byId[item.animation.toZone];
			if (!fromZone || !toZone) continue;

			const fromCenterX = fromZone.x + fromZone.w / 2;
			const fromCenterY = fromZone.y + fromZone.h / 2;
			const toCenterX = toZone.x + toZone.w / 2;
			const toCenterY = toZone.y + toZone.h / 2;
			const p = item.animation.progress;

			positions.push({
				sku: item.sku,
				zone: item.zone,
				x: fromCenterX + (toCenterX - fromCenterX) * p,
				y: fromCenterY + (toCenterY - fromCenterY) * p,
			});
		} else {
			const zone = byId[item.zone];
			if (!zone) continue;

			const count = zoneCounts[item.zone] || 0;
			zoneCounts[item.zone] = count + 1;

			const cols = Math.ceil(Math.sqrt(4));
			const row = Math.floor(count / cols);
			const col = count % cols;
			const spacingX = zone.w / (cols + 1);
			const spacingY = zone.h / 4;

			positions.push({
				sku: item.sku,
				zone: item.zone,
				x: zone.x + spacingX * (col + 1),
				y: zone.y + spacingY * (row + 1),
			});
		}
	}

	return positions;
}

export function drawItems(
	ctx: CanvasRenderingContext2D,
	items: ItemPosition[],
) {
	for (const item of items) {
		const sz = 12;
		const alpha = item.zone === "Dispatched" ? 0.35 : 1;

		ctx.save();
		ctx.globalAlpha = alpha;
		ctx.translate(item.x, item.y);

		ctx.fillStyle = "#e2e8f0cc";
		ctx.fillRect(-sz / 2, -sz / 2, sz, sz);
		ctx.strokeStyle = "#ffffff";
		ctx.lineWidth = 1;
		ctx.strokeRect(-sz / 2, -sz / 2, sz, sz);

		ctx.fillStyle = "#e2e8f0";
		ctx.font = '8px "Courier New"';
		ctx.textAlign = "center";
		ctx.fillText(item.sku, 0, sz / 2 + 12);

		ctx.restore();
	}
}
