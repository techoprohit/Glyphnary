import {
	geometry,
	identity,
	initial,
	Scene,
	shapes,
	type Shape,
	type Camera,
} from "@glyphnary/core";
import { CPU } from "@glyphnary/renderer";
import { useCallback, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const home = { ...initial, distance: 4.6, orthoHeight: 5 };
function Studio() {
	const canvas = useRef<HTMLCanvasElement>(null),
		stats = useRef<HTMLElement>(null);
	const [shape, choose] = useState<Shape>("Cube"),
		[camera, set] = useState<Camera>(home);
	const [spin, play] = useState(
		!matchMedia("(prefers-reduced-motion: reduce)").matches,
	);
	const [angle, light] = useState(25),
		phase = useRef(0);
	const drag = useRef<{ x: number; y: number; pan: boolean } | null>(null);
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
		const cpu = new CPU(),
			scene = new Scene(),
			mesh = geometry(shape);
		scene.register(shape, mesh);
		scene.add(shape, identity(), null, shape);
		const objects = scene.snapshot(),
			ramp = Array.from(" .:-=+*#%@");
		let frame = 0,
			last = 0;
		const draw = (time: number) => {
			const w = el.clientWidth,
				h = el.clientHeight;
			if (!w || !h) return;
			if (spin && last) phase.current += Math.min(50, time - last) * 0.00038;
			last = time;
			const rows = Math.min(96, Math.max(30, Math.floor(h / 10))),
				cols = Math.min(400, Math.max(24, Math.round(((rows * w) / h) * 1.7)));
			const a = (angle * Math.PI) / 180;
			cpu.render(
				objects,
				{
					...camera,
					azimuth: camera.azimuth + phase.current,
					distance: camera.distance * Math.max(1, h / w),
					orthoHeight: camera.orthoHeight * Math.max(1, h / w),
				},
				{
					columns: cols,
					rows,
					glyphs: ramp,
					mode: "solid",
					cellAspect: (w * rows) / (h * cols),
					lightDirection: [Math.sin(a), 0.85, Math.cos(a)],
					ambient: 0.26,
					diffuse: 0.74,
					gamma: 1,
					contrast: 1,
					invert: false,
					foreground: "#aaffcc",
					background: "#090e10",
				},
			);
			ctx.clearRect(0, 0, w, h);
			ctx.font = `bold ${h / rows}px monospace`;
			ctx.textBaseline = "middle";
			ctx.textAlign = "center";
			const colors = [
				"",
				"#527e70",
				"#60a588",
				"#78cda6",
				"#86dfb2",
				"#93ecba",
				"#a7ffce",
				"#c5ffdc",
				"#e4ffdc",
				"#fff",
			];
			for (let i = 0; i < cpu.ids.length; i++)
				if (cpu.ids[i]) {
					const g = cpu.glyphs[i];
					ctx.fillStyle = colors[g];
					ctx.fillText(
						ramp[g],
						(((i % cols) + 0.5) * w) / cols,
						((Math.floor(i / cols) + 0.5) * h) / rows,
					);
				}
			const info =
				cols +
				" × " +
				rows +
				" cells   /   " +
				mesh.indices.length / 3 +
				" triangles";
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
			cpu.dispose();
		};
	}, [camera, shape, angle, spin]);
	return (
		<main>
			<header>
				<strong>✳ Glyphnary</strong>
				<small>CPU renderer / v0.2</small>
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
			<section>
				<canvas
					ref={canvas}
					aria-label={`${shape} ASCII rendering`}
					onContextMenu={(e) => e.preventDefault()}
					onPointerDown={(e) => {
						play(false);
						e.currentTarget.setPointerCapture(e.pointerId);
						drag.current = {
							x: e.clientX,
							y: e.clientY,
							pan: e.shiftKey || e.button === 2,
						};
					}}
					onLostPointerCapture={() => {
						drag.current = null;
					}}
					onPointerMove={(e) => {
						const p = drag.current;
						if (!p) return;
						const dx = e.clientX - p.x,
							dy = e.clientY - p.y;
						p.x = e.clientX;
						p.y = e.clientY;
						if (!p.pan) {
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
				<aside>
					<h2>Geometry</h2>
					<nav>
						{shapes.map((name) => (
							<button
								key={name}
								type="button"
								aria-pressed={shape === name}
								onClick={() => choose(name)}
							>
								{name}
							</button>
						))}
					</nav>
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
