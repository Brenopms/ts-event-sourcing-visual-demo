type Props = {
	running: boolean;
	currentStep?: string;
	onRunScenario: (name: string) => void;
};

const SCENARIOS = [
	{ label: "Happy Path", slug: "happy-path" },
	{ label: "Return Scenario", slug: "return-scenario" },
	{ label: "Error Demo", slug: "error-demo" },
	{ label: "Bulk Activity", slug: "bulk-activity" },
];

export function ScenarioButtons({
	running,
	currentStep,
	onRunScenario,
}: Props) {
	return (
		<div className="backdrop-blur-md bg-black/70 border border-slate-700/50 rounded-lg p-2">
			{currentStep && (
				<p className="text-[10px] text-yellow-400 mb-1 text-center">
					{currentStep}
				</p>
			)}
			<div className="flex gap-1.5 flex-wrap">
				{SCENARIOS.map((scenario) => (
					<button
						key={scenario.slug}
						type="button"
						className="px-2 py-1 text-[10px] font-semibold bg-slate-700 hover:bg-slate-600 text-slate-200 rounded transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
						disabled={running}
						onClick={() => onRunScenario(scenario.slug)}
					>
						{scenario.label}
					</button>
				))}
			</div>
		</div>
	);
}
