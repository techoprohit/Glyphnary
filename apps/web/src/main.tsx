import { useEditor } from "./editor";
import { useFiles } from "./files";
import { paint, type Snapshot } from "./output";
import { initial, type Camera } from "@glyphnary/core";
import { parseRamp, ramps } from "./appearance";
import { useBackend } from "./backend";
import { WebGPU } from "@glyphnary/renderer";
import { useCallback, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const home = { ...initial, distance: 4.6, orthoHeight: 5 };
const defaults = {
	density: 100,
	manual: false,
	columns: 120,
	rows: 80,
	ink: "#a2efc6",
	paper: "#090e10",
	contrast: 1,
	gamma: 1,
	invert: false,
	ramp: ramps.Classic,
};
function Studio() {
	const { surface, backend, requested, change, warning, fallback } =
		useBackend();
	const [style, edit] = useState(defaults);
	const [mode, selectMode] = useState<"solid" | "wireframe" | "point">("solid");
	const [draft, type] = useState(defaults.ramp);
	const update = (patch: Partial<typeof defaults>) =>
		edit((current) => ({ ...current, ...patch }));
	function changeRamp(value: string) {
		type(value);
		const chars = parseRamp(value);
		const ctx = canvas.current?.getContext("2d");
		if (!chars || !ctx) return;
		ctx.save();
		ctx.font = "bold 32px monospace";
		const width = ctx.measureText("M").width;
		const valid = chars.every(
			(c) => Math.abs(ctx.measureText(c).width - width) < 1,
		);
		ctx.restore();
		if (valid) update({ ramp: value });
	}
	const canvas = useRef<HTMLCanvasElement>(null),
		stats = useRef<HTMLElement>(null);
	const [camera, set] = useState<Camera>(home);
	const snapshot = useRef<Snapshot | null>(null);
	const [spin, play] = useState(
		!matchMedia("(prefers-reduced-motion: reduce)").matches,
	);
	const [angle, light] = useState(25),
		phase = useRef(0);
	const editor = useEditor(
		{ camera, style, mode, angle },
		(s) => {
			set(s.camera);
			edit(s.style);
			type(s.style.ramp);
			selectMode(s.mode);
			light(s.angle);
			phase.current = 0;
			play(false);
		},
		phase,
		() => play(false),
	);
	const { objects, overlay } = editor;
	const files = useFiles(snapshot, (m) => editor.add(m.name, m.meshes));
	useEffect(() => {
		function keys(e: KeyboardEvent) {
			if (
				!(e.ctrlKey || e.metaKey) ||
				e.key.toLowerCase() !== "z" ||
				e.target instanceof HTMLInputElement
			)
				return;
			e.preventDefault();
			editor.travel(!e.shiftKey);
		}
		window.addEventListener("keydown", keys);
		return () => window.removeEventListener("keydown", keys);
	}, [editor]);
	const drag = useRef(
		new Map<number, { x: number; y: number; pan: boolean }>(),
	);
	const zoom = useCallback((delta: number) => {
		set((c) => {
			const k = c.projection === "perspective" ? "distance" : "orthoHeight";
			return { ...c, [k]: clamp(c[k] * Math.exp(delta), 2, 14) };
		});
	}, []);
	useEffect(() => {
		const el = canvas.current;
		if (!el) return;
		function wheel(e: WheelEvent) {
			e.preventDefault();
			zoom(e.deltaY * 0.001);
		}
		el.addEventListener("wheel", wheel, { passive: false });
		return () => el.removeEventListener("wheel", wheel);
	}, [zoom]);
	useEffect(() => {
		const el = canvas.current,
			ctx = el?.getContext("2d");
		if (!el || !ctx) return;
		const ramp = parseRamp(style.ramp) ?? Array.from(ramps.Classic);
		let start = 0,
			frames = 0,
			fps = "";
		ctx.font = "bold 32px monospace";
		const aspect = ctx.measureText("M").width / 32;
		let frame = 0,
			last = 0;
		const draw = (time: number) => {
			const w = el.clientWidth,
				h = el.clientHeight;
			if (!w || !h) return;
			if (spin && last) phase.current += Math.min(50, time - last) * 0.00038;
			last = time;
			const rows = style.manual
					? style.rows
					: clamp(Math.round((h * style.density) / 1100), 12, 200),
				cols = style.manual
					? style.columns
					: clamp(Math.round((rows * w) / h / aspect), 12, 800);
			if (!start) start = time;
			frames++;
			if (time - start > 500) {
				fps = `${Math.round(((frames - 1) * 1000) / (time - start))} FPS`;
				frames = 1;
				start = time;
			}
			const a = (angle * Math.PI) / 180;
			const shot: Snapshot = {
				objects,
				aspect,
				camera: {
					...camera,
					azimuth: camera.azimuth + phase.current,
					distance: camera.distance * Math.max(1, h / w),
					orthoHeight: camera.orthoHeight * Math.max(1, h / w),
				},
				settings: {
					columns: cols,
					rows,
					glyphs: ramp,
					mode,
					cellAspect: (w * rows) / (h * cols),
					lightDirection: [Math.sin(a), 0.85, Math.cos(a)],
					ambient: 0.26,
					diffuse: 0.74,
					gamma: style.gamma,
					contrast: style.contrast,
					invert: style.invert,
					foreground: style.ink,
					background: style.paper,
				},
			};
			snapshot.current = shot;
			if (backend instanceof WebGPU) {
				try {
					backend.resize(cols, rows, el.width, el.height);
					backend.render(objects, shot.camera, shot.settings);
					shot.capture = () => backend.captureFrame();
					ctx.clearRect(0, 0, w, h);
				} catch (error) {
					fallback(String(error));
					return;
				}
			} else {
				const cpu = backend;
				cpu.render(objects, shot.camera, shot.settings);
				paint(ctx, cpu, shot.settings, w, h, aspect);
			}
			overlay(ctx, shot, w, h, backend);
			const info =
				cols +
				" × " +
				rows +
				" cells   /   " +
				objects.reduce((total, o) => total + (o.mesh?.indices.length ?? 0), 0) /
					3 +
				" triangles  /  " +
				(spin ? fps : "Paused");
			if (stats.current && stats.current.textContent !== info)
				stats.current.textContent = info;
			if (spin) frame = requestAnimationFrame(draw);
		};
		const observer = new ResizeObserver(() => {
			el.width = el.clientWidth * devicePixelRatio;
			el.height = el.clientHeight * devicePixelRatio;
			ctx.scale(devicePixelRatio, devicePixelRatio);
			cancelAnimationFrame(frame);
			frame = requestAnimationFrame(draw);
		});
		observer.observe(el);
		return () => {
			observer.disconnect();
			cancelAnimationFrame(frame);
		};
	}, [camera, objects, angle, spin, style, mode, overlay, backend, fallback]);
	return (
		<main
			onDragOver={(e) => e.preventDefault()}
			onDrop={(e) => {
				e.preventDefault();
				if (e.dataTransfer.files.length)
					files.start(Array.from(e.dataTransfer.files));
			}}
		>
			<header>
				<strong>✳ Glyphnary</strong>
				<small>{backend instanceof WebGPU ? "WebGPU" : "CPU"} / v0.7</small>
				<button
					type="button"
					onClick={() => {
						phase.current = 0;
						set({ ...home });
						play(false);
					}}
				>
					Reset view
				</button>
			</header>
			<div className="tools">
				{(["solid", "wireframe", "point"] as const).map((m) => (
					<button
						key={m}
						type="button"
						aria-pressed={mode === m}
						onClick={() => selectMode(m)}
					>
						{m}
					</button>
				))}
			</div>
			<section>
				{editor.panel}
				<div className="stage">
					<canvas ref={surface} hidden={!(backend instanceof WebGPU)} />
					<canvas
						ref={canvas}
						aria-label="Scene ASCII rendering"
						tabIndex={0}
						onKeyDown={(e) => {
							if (
								![
									"ArrowUp",
									"ArrowDown",
									"ArrowLeft",
									"ArrowRight",
									"+",
									"-",
									"Home",
								].includes(e.key)
							)
								return;
							e.preventDefault();
							play(false);
							if (e.key === "Home") {
								phase.current = 0;
								set({ ...home });
								return;
							}
							if (e.key === "+" || e.key === "-") {
								zoom(e.key === "+" ? -0.15 : 0.15);
								return;
							}
							set((c) => ({
								...c,
								azimuth:
									c.azimuth +
									(e.key === "ArrowLeft"
										? -0.1
										: e.key === "ArrowRight"
											? 0.1
											: 0),
								elevation: clamp(
									c.elevation +
										(e.key === "ArrowUp"
											? 0.1
											: e.key === "ArrowDown"
												? -0.1
												: 0),
									-1.55,
									1.55,
								),
							}));
						}}
						onContextMenu={(e) => e.preventDefault()}
						onPointerDown={(e) => {
							play(false);
							e.currentTarget.setPointerCapture(e.pointerId);
							if (editor.down(e.nativeEvent.offsetX, e.nativeEvent.offsetY))
								return;
							drag.current.set(e.pointerId, {
								x: e.clientX,
								y: e.clientY,
								pan: e.shiftKey || e.button === 2,
							});
						}}
						onPointerUp={(e) =>
							editor.up(
								e.nativeEvent.offsetX,
								e.nativeEvent.offsetY,
								e.currentTarget.clientWidth,
								e.currentTarget.clientHeight,
								e.shiftKey || e.ctrlKey || e.metaKey,
							)
						}
						onPointerCancel={() => editor.up(0, 0, 1, 1, false, true)}
						onLostPointerCapture={(e) => {
							drag.current.delete(e.pointerId);
						}}
						onPointerMove={(e) => {
							if (editor.move(e.nativeEvent.offsetX, e.nativeEvent.offsetY))
								return;
							const p = drag.current.get(e.pointerId);
							if (!p) return;
							let dx = e.clientX - p.x,
								dy = e.clientY - p.y;
							const other = Array.from(drag.current.values()).find(
								(q) => q !== p,
							);
							if (other) {
								const before = Math.hypot(p.x - other.x, p.y - other.y),
									after = Math.hypot(e.clientX - other.x, e.clientY - other.y);
								if (before > 1 && after > 1) zoom(Math.log(before / after));
								dx /= 2;
								dy /= 2;
							}
							p.x = e.clientX;
							p.y = e.clientY;
							if (!p.pan && !other) {
								set((c) => ({
									...c,
									azimuth: c.azimuth - dx * 0.01,
									elevation: clamp(c.elevation + dy * 0.01, -1.55, 1.55),
								}));
								return;
							}
							const factor =
								(camera.projection === "perspective"
									? camera.distance * 2 * Math.tan(camera.fovY / 2)
									: camera.orthoHeight) /
								Math.min(
									e.currentTarget.clientWidth,
									e.currentTarget.clientHeight,
								);
							set((c) => {
								const a = c.azimuth + phase.current,
									b = c.elevation,
									[x, y, z] = c.target;
								return {
									...c,
									target: [
										x -
											factor *
												(dx * Math.cos(a) + dy * Math.sin(a) * Math.sin(b)),
										y + factor * dy * Math.cos(b),
										z +
											factor *
												(dx * Math.sin(a) - dy * Math.cos(a) * Math.sin(b)),
									],
								};
							});
						}}
					/>
				</div>
				<aside>
					<label>
						Renderer
						<select
							value={requested ? "webgpu" : "cpu"}
							onChange={(e) => change(e.target.value === "webgpu")}
						>
							<option value="cpu">CPU</option>
							<option value="webgpu">WebGPU</option>
						</select>
					</label>
					{warning && (
						<small role="status" title={warning}>
							Using CPU · {warning.slice(0, 80)}
						</small>
					)}
					{files.controls}
					<h2>Glyphs</h2>
					<label>
						<input
							type="checkbox"
							checked={style.manual}
							onChange={(e) => update({ manual: e.target.checked })}
						/>{" "}
						Fixed grid
					</label>
					{style.manual ? (
						(["columns", "rows"] as const).map((k) => (
							<label key={k}>
								{k}
								<output>{style[k]}</output>
								<input
									type="range"
									min="10"
									max={k === "rows" ? 200 : 800}
									value={style[k]}
									onChange={(e) => update({ [k]: +e.target.value })}
								/>
							</label>
						))
					) : (
						<label>
							Resolution <output>{style.density}%</output>
							<input
								type="range"
								min="40"
								max="200"
								step="5"
								value={style.density}
								onChange={(e) => update({ density: +e.target.value })}
							/>
						</label>
					)}
					<label>
						Character set
						<select
							value={
								Object.entries(ramps).find(([, v]) => v === draft)?.[0] ??
								"Custom"
							}
							onChange={(e) =>
								changeRamp(ramps[e.target.value as keyof typeof ramps])
							}
						>
							{Object.keys(ramps).map((name) => (
								<option key={name}>{name}</option>
							))}
							<option disabled>Custom</option>
						</select>
					</label>
					<label>
						Custom characters
						<input
							type="text"
							spellCheck={false}
							maxLength={512}
							aria-invalid={draft !== style.ramp}
							value={draft}
							onChange={(e) => changeRamp(e.target.value)}
						/>
					</label>
					{draft !== style.ramp ? (
						<p role="alert">
							Use 1–128 single-cell characters, including one visible glyph.
							Previous set retained.
						</p>
					) : (
						<p>Order from sparse to dense. Spaces count.</p>
					)}
					<nav>
						{(["ink", "paper"] as const).map((key) => (
							<label key={key}>
								{key === "ink" ? "Foreground" : "Background"}
								<input
									type="color"
									value={style[key]}
									onChange={(e) => update({ [key]: e.target.value })}
								/>
							</label>
						))}
					</nav>
					<label>
						<input
							type="checkbox"
							checked={style.invert}
							onChange={(e) => update({ invert: e.target.checked })}
						/>{" "}
						Invert ramp
					</label>
					{(["contrast", "gamma"] as const).map((key) => (
						<label key={key}>
							{key}
							<output>{style[key].toFixed(2)}</output>
							<input
								type="range"
								min=".25"
								max="2.5"
								step=".05"
								value={style[key]}
								onChange={(e) => update({ [key]: +e.target.value })}
							/>
						</label>
					))}
					<button
						type="button"
						onClick={() => {
							edit(defaults);
							type(defaults.ramp);
							light(25);
						}}
					>
						Reset appearance
					</button>
					<h2>Camera &amp; light</h2>
					<label>
						Projection
						<select
							value={camera.projection}
							onChange={(e) =>
								set({
									...camera,
									projection:
										e.target.value === "perspective"
											? "perspective"
											: "orthographic",
								})
							}
						>
							<option value="perspective">Perspective</option>
							<option value="orthographic">Orthographic</option>
						</select>
					</label>
					<label>
						Light direction<output>{angle}°</output>
						<input
							type="range"
							min="-180"
							max="180"
							value={angle}
							onChange={(e) => light(+e.target.value)}
						/>
					</label>
					<nav>
						<button type="button" onClick={() => zoom(0.15)}>
							Zoom out
						</button>
						<button type="button" onClick={() => zoom(-0.15)}>
							Zoom in
						</button>
					</nav>
					<button type="button" className="spin" onClick={() => play(!spin)}>
						{spin ? "Pause rotation" : "Auto rotate"}
					</button>
				</aside>
			</section>
			<footer>
				<span ref={stats} />
				<small>Drag to orbit · Shift + drag to pan · Scroll to zoom</small>
			</footer>
		</main>
	);
}
const root = document.getElementById("root");
if (root) createRoot(root).render(<Studio />);
