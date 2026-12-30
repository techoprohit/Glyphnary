import { apply, cameraMatrix, initial } from "@glyphnary/core";
import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";
function Lab() {
	const ref = useRef<HTMLCanvasElement>(null);
	const [camera, set] = useState(initial);
	useEffect(() => {
		const canvas = ref.current;
		if (!canvas) return;
		function draw() {
			if (!canvas) return;
			const ctx = canvas.getContext("2d");
			if (!ctx) return;
			const w = canvas.clientWidth,
				h = canvas.clientHeight;
			if (!w || !h) return;
			canvas.width = w * devicePixelRatio;
			canvas.height = h * devicePixelRatio;
			ctx.scale(devicePixelRatio, devicePixelRatio);
			const m = cameraMatrix(camera, w / h);
			ctx.font = "bold 14px monospace";
			ctx.textAlign = "center";
			for (let i = -30; i <= 30; i++)
				for (let j = -30; j <= 30; j++) {
					const x = i / 10,
						z = j / 10,
						y =
							1.2 *
							Math.cos(x * 1.5) *
							Math.cos(z * 1.5) *
							Math.exp(-0.13 * (x * x + z * z));
					const [a, b, d, t] = apply(m, [x, y, z, 1]);
					if (t <= 0 || d < 0 || d >= t) continue;
					ctx.fillStyle = y > 0.45 ? "#dcffbb" : y > 0 ? "#79e7ba" : "#419e91";
					ctx.fillText(
						y > 0.7 ? "#" : y > 0.28 ? "+" : y > 0 ? "•" : ".",
						((1 + a / t) * w) / 2,
						((1 - b / t) * h) / 2,
					);
				}
		}
		const observer = new ResizeObserver(draw);
		observer.observe(canvas);
		draw();
		return () => observer.disconnect();
	}, [camera]);
	return (
		<main>
			<header>
				<strong>✳ Glyphnary</strong>
				<small>v0.1 / Camera diagnostics</small>
				<button type="button" onClick={() => set(initial)}>
					Reset view
				</button>
			</header>
			<section>
				<canvas ref={ref} aria-label="Projected calibration points" />
				<aside>
					<h2>Camera</h2>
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
					{(
						[
							"azimuth",
							"elevation",
							camera.projection === "perspective" ? "distance" : "orthoHeight",
						] as const
					).map((k) => (
						<label key={k}>
							{k === "orthoHeight" ? "View height" : k}
							<output>{camera[k].toFixed(2)}</output>
							<input
								type="range"
								min={k === "azimuth" ? -3.14 : k === "elevation" ? -1.55 : 5}
								max={k === "azimuth" ? 3.14 : k === "elevation" ? 1.55 : 16}
								step=".01"
								value={camera[k]}
								onChange={(e) =>
									set({ ...camera, [k]: e.target.valueAsNumber })
								}
							/>
						</label>
					))}
				</aside>
			</section>
			<footer>Calibration surface · 3,721 samples · Angles in radians</footer>
		</main>
	);
}
const root = document.getElementById("root");
if (root) createRoot(root).render(<Lab />);
