import { CPU, WebGPU } from "@glyphnary/renderer";
import { useEffect, useRef, useState, useCallback } from "react";

export function useBackend() {
	const surface = useRef<HTMLCanvasElement>(null);
	const [cpu] = useState(() => new CPU());
	const [gpu, activate] = useState<WebGPU | null>(null);
	const [requested, request] = useState(true);
	const [warning, warn] = useState("");
	const fallback = useCallback((reason: string) => {
		activate(null);
		request(false);
		warn(reason);
	}, []);
	useEffect(() => {
		if (!requested || !surface.current) return;
		let live = true;
		const renderer = new WebGPU(surface.current, (reason) => {
			if (live) fallback(reason);
		});
		renderer.initialize().then(
			() => {
				if (live) activate(renderer);
			},
			(error) => {
				if (live) fallback(String(error));
			},
		);
		return () => {
			live = false;
			renderer.dispose();
		};
	}, [requested, fallback]);
	function change(enabled: boolean) {
		warn("");
		activate(null);
		request(enabled);
	}
	return { surface, backend: gpu ?? cpu, requested, change, warning, fallback };
}
