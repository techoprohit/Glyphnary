import { TerrainPanel } from "./terrain";
import { useState, useRef, useMemo, useEffect } from "react";
import {
	geometry,
	shapes,
	apply,
	cameraMatrix,
	mul,
	type Camera,
	type MeshData,
} from "@glyphnary/core";
import { get, set } from "idb-keyval";
import {
	check,
	descendants,
	flatten,
	item,
	pack,
	unpack,
	example,
	type Field,
	type Item,
} from "./project";
import type { Snapshot } from "./output";
import type { CPU } from "@glyphnary/renderer";
type Settings = Omit<
	ReturnType<typeof unpack>,
	"items" | "schemaVersion" | "camera"
> & { camera: Camera };
const axes = ["X", "Y", "Z"];
const fields: Field[] = ["position", "rotation", "scale"];
const limit = (x: number, k: Field) =>
	Math.min(
		k === "scale" ? 100 : 10000,
		Math.max(k === "scale" ? 0.01 : -10000, x),
	);
function Entry({
	label,
	value,
	save,
}: {
	label: string;
	value: string | number;
	save: (s: string) => void;
}) {
	const [draft, change] = useState(String(value));
	useEffect(() => change(String(value)), [value]);
	return (
		<input
			aria-label={label}
			type={typeof value === "number" ? "number" : "text"}
			step="any"
			value={draft}
			onChange={(e) => change(e.target.value)}
			onBlur={() => {
				if (draft.trim() && draft !== String(value)) save(draft.trim());
				change(String(value));
			}}
			onKeyDown={(e) => {
				if (e.key === "Enter") e.currentTarget.blur();
				if (e.key === "Escape") change(String(value));
			}}
		/>
	);
}
export function useEditor(
	settings: Settings,
	restore: (s: Settings) => void,
	phase: React.RefObject<number>,
	pause: () => void,
) {
	const [nodes, show] = useState(() => [item("Cube", [geometry("Cube")])]);
	const [selected, pick] = useState<string[]>([]);
	const [field, tool] = useState<Field>("position");
	const [notice, say] = useState("Opening local scene…"),
		[ready, enable] = useState(false);
	const history = useRef<{ past: Item[][]; future: Item[][] }>({
		past: [],
		future: [],
	});
	const rows = useMemo(() => flatten(nodes), [nodes]);
	const objects = useMemo(
		() =>
			rows.flatMap((r) =>
				r.shown
					? r.node.meshes.map((mesh) => ({
							id: r.node.id,
							world: r.world,
							mesh,
						}))
					: [],
			),
		[rows],
	);
	const current = nodes.find((n) => n.id === selected[0]);
	const targeted = (n: Item) => selected.includes(n.id);
	const saveSettings = JSON.stringify(settings);
	const initialRestore = useRef(restore);
	function load(data: unknown) {
		const { items, ...view } = unpack(data);
		history.current = { past: [], future: [] };
		show(items);
		pick([]);
		initialRestore.current(view);
	}
	const open = useRef(load);
	useEffect(() => {
		let live = true;
		get("glyphnary-v1")
			.then((data) => {
				if (!live) return;
				if (data) open.current(data);
				enable(true);
			})
			.catch(() => {
				if (live) say("Recovery failed. Save manually or open a project.");
			});
		return () => {
			live = false;
		};
	}, []);
	const gesture = useRef<{
		axis: number;
		dx: number;
		dy: number;
		x: number;
		y: number;
		before: Item[];
		key: Field;
	} | null>(null);
	useEffect(() => {
		if (!ready) return;
		say("Unsaved changes");
		let live = true;
		const timer = setTimeout(() => {
			const view = JSON.parse(saveSettings);
			view.camera.azimuth += phase.current;
			set("glyphnary-v1", { ...pack(nodes), ...view })
				.then(() => {
					if (live) say("Saved locally");
				})
				.catch(() => {
					if (live) say("Autosave failed. Download a copy.");
				});
		}, 800);
		return () => {
			live = false;
			clearTimeout(timer);
		};
	}, [nodes, ready, saveSettings, phase]);
	function commit(next: Item[], before = nodes) {
		try {
			check(next);
		} catch (e) {
			say(String(e));
			return false;
		}
		history.current = {
			past: [...history.current.past.slice(-99), before],
			future: [],
		};
		show(next);
		pause();
		return true;
	}
	function travel(undo: boolean) {
		const h = history.current,
			from = undo ? h.past : h.future,
			to = undo ? h.future : h.past;
		const next = from.pop();
		if (!next) return;
		to.push(nodes);
		show(next);
		pick([]);
		pause();
	}
	function add(name: string, meshes: MeshData[]) {
		const n = item(
			name,
			meshes,
			nodes.length ? (((nodes.length + 1) % 5) - 1) * 1.35 : 0,
		);
		if (commit([...nodes, n])) pick([n.id]);
	}
	function select(id: string, extend: boolean) {
		pending.current++;
		pick((old) =>
			!id
				? []
				: !extend
					? [id]
					: old.includes(id)
						? old.filter((x) => x !== id)
						: [id, ...old],
		);
		pause();
	}
	function duplicate() {
		const copies = nodes.filter(targeted).map((n) => ({
			...n,
			id: crypto.randomUUID(),
			name: `${n.name.slice(0, 245)} copy`,
			position: [
				limit(n.position[0] + 0.6, "position"),
				n.position[1],
				n.position[2],
			] as Item["position"],
		}));
		if (commit([...nodes, ...copies])) pick(copies.map((n) => n.id));
	}
	const excluded = descendants(nodes, selected);
	function remove() {
		commit(nodes.filter((n) => !excluded.has(n.id)));
		pick([]);
	}
	function change(
		source: Item[],
		k: Field,
		i: number,
		fn: (v: number) => number,
	) {
		return source.map((n) => {
			if (!targeted(n)) return n;
			const v = [...n[k]] as Item["position"];
			v[i] = limit(fn(v[i]), k);
			return { ...n, [k]: v };
		});
	}
	const handles = useRef<
		{
			axis: number;
			x: number;
			y: number;
			dx: number;
			dy: number;
			units: number;
		}[]
	>([]);
	type Picker = Pick<CPU, "columns" | "rows" | "pick">;
	const pending = useRef(0);
	const buffer = useRef<Picker | null>(null);
	const overlay = useMemo(
		() =>
			(
				ctx: CanvasRenderingContext2D,
				shot: Snapshot,
				w: number,
				h: number,
				cpu: Picker,
			) => {
				buffer.current = cpu;
				handles.current = [];
				const row = rows.find((r) => r.node.id === selected[0]);
				if (!row?.shown) return;
				const proj = mul(cameraMatrix(shot.camera, w / h), row.parentWorld);
				const project = (v: number[]) => {
					const [x, y, , t] = apply(proj, [v[0], v[1], v[2], 1]);
					return [((1 + x / t) * w) / 2, ((1 - y / t) * h) / 2, t];
				};
				const [x, y, t] = project(row.node.position);
				if (t <= 0) return;
				ctx.save();
				ctx.font = "bold 12px monospace";
				ctx.lineWidth = 2;
				for (let i = 0; i < 3; i++) {
					const v = [...row.node.position];
					v[i] += 0.01;
					const [a, b] = project(v),
						length = Math.hypot(a - x, b - y);
					if (length < 0.0001) continue;
					const dx = (a - x) / length,
						dy = (b - y) / length,
						r = Math.min(75, w * 0.17, h * 0.17),
						endX = x + dx * r,
						endY = y + dy * r;
					handles.current.push({
						axis: i,
						x: endX,
						y: endY,
						dx,
						dy,
						units: 0.01 / length,
					});
					ctx.fillStyle = ctx.strokeStyle = ["#ff9393", "#c4ff91", "#85c6ff"][
						i
					];
					ctx.beginPath();
					ctx.moveTo(x, y);
					ctx.lineTo(endX, endY);
					ctx.stroke();
					ctx.beginPath();
					ctx.arc(endX, endY, 11, 0, 2 * Math.PI);
					ctx.fill();
					ctx.fillStyle = "#101820";
					ctx.fillText(axes[i], endX, endY);
				}
				ctx.restore();
			},
		[rows, selected],
	);
	const tap = useRef<number[] | null>(null);
	function down(x: number, y: number) {
		const h = handles.current.find((v) => Math.hypot(v.x - x, v.y - y) < 15);
		tap.current = [x, y];
		if (!h) return false;
		gesture.current = {
			...h,
			x,
			y,
			before: nodes,
			key: field,
			dx:
				h.dx * (field === "position" ? h.units : field === "scale" ? 0.01 : 1),
			dy:
				h.dy * (field === "position" ? h.units : field === "scale" ? 0.01 : 1),
		};
		return true;
	}
	function move(x: number, y: number) {
		const g = gesture.current;
		if (tap.current && Math.hypot(x - tap.current[0], y - tap.current[1]) > 4)
			tap.current = null;
		if (!g) return false;
		show(
			change(
				g.before,
				g.key,
				g.axis,
				(v) => v + (x - g.x) * g.dx + (y - g.y) * g.dy,
			),
		);
		return true;
	}
	function up(
		x: number,
		y: number,
		w: number,
		h: number,
		multi: boolean,
		cancel = false,
	) {
		const g = gesture.current;
		gesture.current = null;
		if (g) {
			if (cancel) show(g.before);
			else if (nodes !== g.before) commit(nodes, g.before);
		} else if (!cancel && tap.current && buffer.current) {
			const cpu = buffer.current;
			const token = ++pending.current;
			cpu
				.pick(Math.floor((x / w) * cpu.columns), Math.floor((y / h) * cpu.rows))
				.then(
					(id) => {
						if (token === pending.current && buffer.current === cpu)
							select(id ?? "", multi);
					},
					() => {
						/* A device switch can cancel an outstanding read. */
					},
				);
		}
		tap.current = null;
	}
	function download() {
		const data = {
			...pack(nodes),
			...settings,
			camera: {
				...settings.camera,
				azimuth: settings.camera.azimuth + phase.current,
			},
		};
		const link = document.createElement("a"),
			url = URL.createObjectURL(
				new Blob([JSON.stringify(data)], { type: "application/json" }),
			);
		link.href = url;
		link.download = "Scene.glyphnary.json";
		link.click();
		setTimeout(() => URL.revokeObjectURL(url), 30000);
	}
	return {
		objects,
		add,
		overlay,
		down,
		move,
		up,
		travel,
		panel: (
			<aside className="hierarchy">
				<h2>
					Scene <output>{nodes.length}</output>
				</h2>
				<nav>
					<button type="button" onClick={download}>
						Save project
					</button>
					<label className="upload">
						Open project
						<input
							type="file"
							accept=".json"
							onChange={async (e) => {
								const f = e.target.files?.[0];
								e.target.value = "";
								if (!f) return;
								try {
									if (f.size > 190000000) throw Error();
									const data = JSON.parse(await f.text());
									if (confirm("Replace the current scene and history?")) {
										load(data);
										enable(true);
									}
								} catch {
									say("Invalid project. Scene unchanged.");
								}
							}}
						/>
					</label>
				</nav>
				<div className="notice" role="status">
					{notice}
				</div>
				<nav>
					<button
						type="button"
						disabled={!history.current.past.length}
						onClick={() => travel(true)}
					>
						Undo
					</button>
					<button
						type="button"
						disabled={!history.current.future.length}
						onClick={() => travel(false)}
					>
						Redo
					</button>
				</nav>
				<h2>Add object</h2>
				<nav className="add">
					{shapes.map((s) => (
						<button key={s} type="button" onClick={() => add(s, [geometry(s)])}>
							{s}
						</button>
					))}
				</nav>
				<TerrainPanel
					key={current?.id ?? "new"}
					value={current?.terrain}
					apply={(terrain, mesh) => {
						if (current?.terrain)
							return commit(
								nodes.map((n) =>
									n === current ? { ...n, terrain, meshes: [mesh] } : n,
								),
							);
						const n = item("Terrain", [mesh]);
						n.terrain = terrain;
						n.position = [0, -1, 0];
						n.scale = [0.22, 0.22, 0.22];
						if (!commit([...nodes, n])) return false;
						pick([n.id]);
						return true;
					}}
				/>
				<h2>Hierarchy</h2>
				{rows.map(({ node: n, depth, shown }) => (
					<div
						key={n.id}
						className="tree"
						style={{ paddingLeft: Math.min(depth, 5) * 10 }}
					>
						<button
							type="button"
							aria-pressed={targeted(n)}
							onClick={(e) =>
								select(n.id, e.shiftKey || e.ctrlKey || e.metaKey)
							}
						>
							{shown ? "◇" : "·"} {n.name}
						</button>
						<button
							type="button"
							onClick={() =>
								commit(
									nodes.map((o) =>
										o === n ? { ...o, visible: !o.visible } : o,
									),
								)
							}
						>
							{n.visible ? "Hide" : "Show"}
						</button>
					</div>
				))}
				{current && (
					<>
						<h2>
							{selected.length > 1 ? `${selected.length} selected` : "Object"}
						</h2>
						<Entry
							label="Object name"
							value={current.name}
							save={(name) =>
								commit(
									nodes.map((n) =>
										n === current ? { ...n, name: name.slice(0, 255) } : n,
									),
								)
							}
						/>
						<label>
							Parent
							<select
								value={current.parent ?? ""}
								onChange={(e) =>
									commit(
										nodes.map((n) =>
											targeted(n)
												? { ...n, parent: e.target.value || null }
												: n,
										),
									)
								}
							>
								<option value="">World</option>
								{nodes
									.filter((n) => !excluded.has(n.id))
									.map((n) => (
										<option value={n.id} key={n.id}>
											{n.name}
										</option>
									))}
							</select>
						</label>
						<nav>
							<button type="button" onClick={duplicate}>
								Duplicate
							</button>
							<button type="button" onClick={remove}>
								Delete{excluded.size > selected.length ? " subtree" : ""}
							</button>
						</nav>
						<h2>Transform</h2>
						<nav className="add">
							{fields.map((k, i) => (
								<button
									key={k}
									type="button"
									aria-pressed={field === k}
									onClick={() => tool(k)}
								>
									{["Move", "Rotate", "Scale"][i]}
								</button>
							))}
						</nav>
						{fields.map((k) => (
							<div key={k} className="coords">
								{axes.map((a, i) => (
									<div key={a}>
										{i === 0 ? (k === "rotation" ? "° " : `${k} `) : ""}
										{a}
										<Entry
											label={`${k} ${a}`}
											value={+current[k][i].toFixed(4)}
											save={(s) => {
												if (Number.isFinite(+s))
													commit(change(nodes, k, i, () => +s));
											}}
										/>
									</div>
								))}
							</div>
						))}
						<div className="notice">
							Drag a colored axis handle. Rotation uses degrees. Shift-click to
							select more.
						</div>
					</>
				)}
				<button
					className="sample"
					type="button"
					onClick={() => {
						commit(example());
						pick([]);
					}}
				>
					Load two-object example
				</button>
			</aside>
		),
	};
}
