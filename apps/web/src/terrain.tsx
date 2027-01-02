import { defaults, ranges, type Terrain } from "@glyphnary/terrain";
import type { MeshData } from "@glyphnary/core";
import { useEffect, useRef, useState } from "react";
const names = {
	size: "Terrain size",
	resolution: "Grid divisions",
	amplitude: "Height",
	frequency: "Frequency",
	octaves: "Octaves",
	persistence: "Persistence",
	lacunarity: "Lacunarity",
	shading: "Height shading",
};
const presets = {
	Mountains: { ...defaults, frequency: 0.19, amplitude: 6, persistence: 0.55 },
	Valleys: {
		...defaults,
		frequency: 0.08,
		amplitude: 4,
		octaves: 3,
		persistence: 0.35,
	},
	Foothills: { ...defaults, frequency: 0.26, amplitude: 1.6 },
};
export function TerrainPanel({
	value,
	apply,
}: {
	value?: Terrain;
	apply: (settings: Terrain, mesh: MeshData) => boolean;
}) {
	const [pending, queue] = useState<Terrain | null>(null);
	const [error, report] = useState("");
	const revision = useRef(0);
	const latest = useRef(apply);
	useEffect(() => {
		latest.current = apply;
	}, [apply]);
	const settings = pending ?? value ?? defaults;
	function change(next: Terrain | null) {
		revision.current++;
		report("");
		queue(next);
	}
	useEffect(() => {
		if (!pending?.seed.trim()) return;
		const token = revision.current;
		let worker: Worker | undefined,
			live = true;
		function finish(mesh?: MeshData) {
			if (!live || token !== revision.current || !pending) return;
			if (!mesh || !latest.current(pending, mesh))
				report("Terrain could not be applied. Check the scene limits.");
			queue(null);
		}
		const timer = setTimeout(() => {
			try {
				worker = new Worker(new URL("./terrain.worker.ts", import.meta.url), {
					type: "module",
				});
				worker.onmessage = (e) => finish(e.data);
				worker.onerror = () => finish();
				worker.postMessage(pending);
			} catch {
				finish();
			}
		}, 120);
		return () => {
			live = false;
			clearTimeout(timer);
			worker?.terminate();
		};
	}, [pending]);
	return (
		<div className="terrain">
			{!value ? (
				<button
					className="land"
					type="button"
					disabled={!!pending}
					onClick={() => change({ ...defaults })}
				>
					+ Add terrain
				</button>
			) : (
				<>
					<h2>Terrain</h2>
					<nav className="add">
						{Object.entries(presets).map(([name, p]) => (
							<button
								key={name}
								type="button"
								onClick={() =>
									change({
										...p,
										seed: settings.seed,
										resolution: settings.resolution,
									})
								}
							>
								{name}
							</button>
						))}
					</nav>
					<label>
						Seed
						<input
							type="text"
							maxLength={64}
							value={settings.seed}
							onChange={(e) => change({ ...settings, seed: e.target.value })}
						/>
					</label>
					<button
						type="button"
						onClick={() =>
							change({ ...settings, seed: crypto.randomUUID().slice(0, 8) })
						}
					>
						New seed
					</button>
					{(Object.keys(ranges) as (keyof typeof ranges)[]).map((k) => {
						const [min, max, step] = ranges[k];
						return (
							<label key={k}>
								{names[k]}
								<output>{settings[k]}</output>
								<input
									type="range"
									aria-label={names[k]}
									min={min}
									max={max}
									step={step}
									value={settings[k]}
									onChange={(e) =>
										change({ ...settings, [k]: +e.target.value })
									}
								/>
							</label>
						);
					})}
					<div className="notice">
						{(2 * settings.resolution ** 2).toLocaleString()} triangles
					</div>
				</>
			)}
			{pending && (
				<button type="button" onClick={() => change(null)}>
					{pending.seed.trim()
						? "Generating… Cancel"
						: "Enter a seed or cancel"}
				</button>
			)}
			{error && <div role="alert">{error}</div>}
		</div>
	);
}
