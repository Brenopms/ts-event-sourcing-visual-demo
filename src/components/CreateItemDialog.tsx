import { useState } from "react";

type Props = {
	open: boolean;
	onClose: () => void;
	onCreate: (sku: string, quantity: number) => void;
	error?: string;
};

export function CreateItemDialog({ open, onClose, onCreate, error }: Props) {
	const [sku, setSku] = useState("");
	const [quantity, setQuantity] = useState("1");
	const [localError, setLocalError] = useState("");

	if (!open) return null;

	const handleCreate = () => {
		if (sku.trim().length === 0) {
			setLocalError("SKU cannot be empty");
			return;
		}
		setLocalError("");
		onCreate(sku.trim(), Number.parseInt(quantity, 10));
	};

	return (
		<div className="fixed inset-0 z-50 flex items-center justify-center">
			{/* Backdrop */}
			<div
				className="absolute inset-0 bg-black/50"
				onClick={onClose}
				onKeyDown={(e) => {
					if (e.key === "Escape") onClose();
				}}
			/>

			{/* Dialog */}
			<div className="relative backdrop-blur-md bg-black/80 border border-slate-700/50 rounded-lg p-4 w-64">
				<h3 className="text-sm font-semibold text-slate-200 mb-3">
					Create Item
				</h3>

				<div className="space-y-2 mb-3">
					<div>
						<label
							htmlFor="sku-input"
							className="block text-[11px] text-slate-400 mb-1"
						>
							SKU
						</label>
						<input
							id="sku-input"
							type="text"
							className="w-full px-2 py-1 text-xs bg-slate-800 border border-slate-600 rounded text-slate-200 focus:outline-none focus:border-blue-500"
							value={sku}
							onChange={(e) => setSku(e.target.value)}
							placeholder="e.g. SKU-001"
						/>
					</div>

					<div>
						<label
							htmlFor="qty-input"
							className="block text-[11px] text-slate-400 mb-1"
						>
							Quantity
						</label>
						<input
							id="qty-input"
							type="number"
							min="1"
							className="w-full px-2 py-1 text-xs bg-slate-800 border border-slate-600 rounded text-slate-200 focus:outline-none focus:border-blue-500"
							value={quantity}
							onChange={(e) => setQuantity(e.target.value)}
						/>
					</div>
				</div>

				{error && (
					<p className="text-xs text-red-400 bg-red-500/10 border border-red-500/30 px-2 py-1 rounded mb-3">
						{error}
					</p>
				)}

				{localError && (
					<p className="text-xs text-red-400 bg-red-500/10 border border-red-500/30 px-2 py-1 rounded mb-3">
						{localError}
					</p>
				)}

				<div className="flex gap-2 justify-end">
					<button
						type="button"
						className="px-3 py-1 text-xs text-slate-400 hover:text-slate-200 transition-colors"
						onClick={onClose}
					>
						Cancel
					</button>
					<button
						type="button"
						className="px-3 py-1 text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white rounded transition-colors"
						onClick={handleCreate}
					>
						Create
					</button>
				</div>
			</div>
		</div>
	);
}
