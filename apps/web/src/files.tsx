import { useRef, useState, useEffect } from "react";
import type { Options, Snapshot } from "./output";
import type { load } from "./model";
export type Model = Awaited<ReturnType<typeof load>>;
export function useFiles(
	snapshot: React.RefObject<Snapshot | null>,
	accept: (model: Model) => void,
) {
	const active = useRef<Worker | null>(null);
	const [progress, report] = useState<number | null>(null),
		[message, notify] = useState("");
	const [format, select] = useState<Options["format"]>("png"),
		[size, resize] = useState(3840),
		[fps, rate] = useState(15),
		[seconds, duration] = useState(3);
	useEffect(() => () => active.current?.terminate(), []);
	function stop(msg: string) {
		active.current?.terminate();
		active.current = null;
		report(null);
		notify(msg);
	}
	async function start(files?: File[]) {
		if (active.current || (!files && !snapshot.current)) return;
		const worker = new Worker(new URL("./jobs.worker.ts", import.meta.url), {
			type: "module",
		});
		active.current = worker;
		report(0);
		notify(files ? "Loading model…" : "Rendering…");
		worker.onerror = () => {
			if (active.current === worker)
				stop("Processing failed. Check your file or reduce export size.");
		};
		worker.onmessage = ({ data }) => {
			if (active.current !== worker) return;
			if (data.error) return stop(data.error);
			if (data.model) {
				accept(data.model);
				return stop("Loaded geometry · Materials ignored");
			}
			if (data.blob) {
				const a = document.createElement("a"),
					url = URL.createObjectURL(data.blob);
				a.href = url;
				a.download = `Glyphnary.${format}`;
				a.click();
				setTimeout(() => URL.revokeObjectURL(url), 30000);
				return stop("Download started");
			}
			report(data.progress);
		};
		if (files) return worker.postMessage({ files });
		if (!snapshot.current) return stop("Frame unavailable");
		const { capture, ...shot } = snapshot.current;
		if (capture && format !== "gif") {
			try {
				shot.grid = await capture();
				shot.objects = [];
			} catch {
				if (active.current === worker) stop("Frame unavailable. Retry export.");
				return;
			}
		}
		if (active.current === worker)
			worker.postMessage({
				snapshot: shot,
				options: { format, size, fps, seconds },
			});
	}
	const busy = progress !== null;
	return {
		start,
		controls: (
			<div className="files">
				<label className="upload">
					Import model
					<input
						type="file"
						multiple
						disabled={busy}
						accept=".obj,.stl,.gltf,.glb,.bin"
						onChange={(e) => {
							if (e.target.files?.length) start(Array.from(e.target.files));
							e.target.value = "";
						}}
					/>
				</label>
				<p>Drop OBJ, STL, GLB or glTF + BIN · 50 MiB</p>
				<fieldset disabled={busy}>
					<label>
						Export as
						<select
							value={format}
							onChange={(e) => {
								select(e.target.value as Options["format"]);
								resize(e.target.value === "gif" ? 640 : 3840);
							}}
						>
							<option value="png">PNG image</option>
							<option value="txt">ASCII text (UTF-8)</option>
							<option value="gif">GIF · 360° orbit</option>
						</select>
					</label>
					{format !== "txt" && (
						<label>
							Long edge
							<select value={size} onChange={(e) => resize(+e.target.value)}>
								{(format === "gif"
									? [320, 640, 800, 1024]
									: [1080, 1920, 2560, 3840, 4096]
								).map((x) => (
									<option key={x} value={x}>
										{x} px
									</option>
								))}
							</select>
						</label>
					)}
					{format === "gif" && (
						<>
							<label>
								Duration · {seconds}s
								<input
									type="range"
									min="1"
									max="10"
									value={seconds}
									onChange={(e) => duration(+e.target.value)}
								/>
							</label>
							<label>
								FPS
								<select value={fps} onChange={(e) => rate(+e.target.value)}>
									{[10, 15, 20, 25, 30].map((n) => (
										<option key={n}>{n}</option>
									))}
								</select>
							</label>
						</>
					)}
					<button type="button" onClick={() => start()}>
						Export {format.toUpperCase()}
					</button>
				</fieldset>
				{busy && (
					<>
						<progress
							aria-label="Processing"
							max="1"
							value={progress || undefined}
						/>
						<button type="button" onClick={() => stop("Cancelled")}>
							Cancel
						</button>
					</>
				)}
				<div role="status">{message}</div>
			</div>
		),
	};
}
