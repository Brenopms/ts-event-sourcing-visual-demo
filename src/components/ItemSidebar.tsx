import type { RenderItem } from "../render/warehouse-renderer";

type Props = {
	items: RenderItem[];
	onCreateItem: () => void;
	onSelectItem: (sku: string) => void;
};

const ZONE_BADGES: Record<string, string> = {
	Receiving: "bg-blue-500/20 text-blue-400",
	Storage: "bg-green-500/20 text-green-400",
	Picking: "bg-yellow-500/20 text-yellow-400",
	ShippingDock: "bg-red-500/20 text-red-400",
	Dispatched: "bg-purple-500/20 text-purple-400",
};

export function ItemSidebar({ items, onCreateItem, onSelectItem }: Props) {
	return (
		<div className="backdrop-blur-md bg-black/70 border border-slate-700/50 rounded-lg p-3 w-52">
			<button
				type="button"
				className="w-full mb-2 px-3 py-1.5 text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white rounded transition-colors"
				onClick={onCreateItem}
			>
				+ New Item
			</button>

			{items.length === 0 ? (
				<p className="text-xs text-slate-500 italic text-center py-2">
					No items yet
				</p>
			) : (
				<ul className="space-y-1">
					{items.map((item) => (
						<li key={item.sku}>
							<button
								type="button"
								className="w-full text-left px-2 py-1 rounded text-xs hover:bg-slate-800/50 transition-colors flex items-center justify-between"
								onClick={() => onSelectItem(item.sku)}
							>
								<span className="text-slate-300 font-mono">{item.sku}</span>
								<span
									className={`text-[10px] px-1.5 py-0.5 rounded ${
										ZONE_BADGES[item.zone] || "bg-slate-500/20 text-slate-400"
									}`}
								>
									{item.zone}
								</span>
							</button>
						</li>
					))}
				</ul>
			)}
		</div>
	);
}
