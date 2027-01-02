/// <reference types="@webgpu/types" />
import {
	cameraMatrix,
	inverse,
	mul,
	transpose,
	type RendererBackend,
	type MeshData,
	type Scene,
	type RenderSettings,
	type Camera,
} from "@glyphnary/core";
import { edges } from "./index";
import { geometry, composition } from "./shaders";

function upload(
	device: GPUDevice,
	data: Float32Array | Uint32Array,
	usage: number,
) {
	const buffer = device.createBuffer({
		size: data.byteLength,
		usage,
		mappedAtCreation: true,
	});
	new Uint8Array(buffer.getMappedRange()).set(
		new Uint8Array(data.buffer, data.byteOffset, data.byteLength),
	);
	buffer.unmap();
	return buffer;
}
function allocate(device: GPUDevice, m: MeshData) {
	let low = Infinity,
		high = -Infinity;
	for (let i = 1; i < m.positions.length; i += 3) {
		low = Math.min(low, m.positions[i]);
		high = Math.max(high, m.positions[i]);
	}
	const positions = upload(device, m.positions, GPUBufferUsage.VERTEX),
		normals = upload(device, m.normals, GPUBufferUsage.VERTEX),
		triangles = upload(device, m.indices, GPUBufferUsage.INDEX);
	let lines: GPUBuffer | undefined;
	return {
		positions,
		normals,
		triangles,
		low,
		high,
		wire() {
			lines ??= upload(
				device,
				new Uint32Array(edges(m.indices).flat()),
				GPUBufferUsage.INDEX,
			);
			return lines;
		},
		destroy() {
			positions.destroy();
			normals.destroy();
			triangles.destroy();
			lines?.destroy();
		},
	};
}
const color = (hex: string) => [
	...[1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255),
	1,
];

export class WebGPU implements RendererBackend {
	columns = 0;
	rows = 0;
	private revision = 0;
	private names: string[] = [];
	private meshes = new Map<MeshData, ReturnType<typeof allocate>>();
	private draws: { buffer: GPUBuffer; group: GPUBindGroup }[] = [];
	private device!: GPUDevice;
	private context!: GPUCanvasContext;
	private pipelines = new Map<string, GPURenderPipeline>();
	private layout!: GPUBindGroupLayout;
	private screen!: GPURenderPipeline;
	private style!: GPUBuffer;
	private atlas!: GPUTexture;
	private ramp = "";
	private cells?: GPUTexture;
	private depth?: GPUTexture;
	private compositionGroup!: GPUBindGroup;
	private closed = false;
	constructor(
		private canvas: HTMLCanvasElement,
		private failed: (message: string) => void,
	) {}
	getCapabilities() {
		return { backend: "webgpu" as const };
	}
	async initialize() {
		const adapter = await navigator.gpu?.requestAdapter();
		if (!adapter) throw Error("WebGPU unavailable");
		const device = await adapter.requestDevice();
		if (this.closed) {
			device.destroy();
			return;
		}
		this.device = device;
		device.lost.then(() => {
			if (!this.closed) this.failed("GPU device lost");
		});
		device.onuncapturederror = (event) => {
			if (!this.closed) this.failed(event.error.message);
		};
		const context = this.canvas.getContext("webgpu");
		if (!context) throw Error("WebGPU canvas unavailable");
		this.context = context;
		const format = navigator.gpu.getPreferredCanvasFormat();
		device.pushErrorScope("validation");
		context.configure({ device, format });
		this.layout = device.createBindGroupLayout({
			entries: [
				{
					binding: 0,
					visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
					buffer: {},
				},
			],
		});
		const module = device.createShaderModule({ code: geometry }),
			layout = device.createPipelineLayout({ bindGroupLayouts: [this.layout] });
		for (const mode of ["solid", "double", "wireframe", "point"]) {
			this.pipelines.set(
				mode,
				device.createRenderPipeline({
					layout,
					vertex: {
						module,
						entryPoint: "project",
						buffers: [0, 1].map((shaderLocation) => ({
							arrayStride: 12,
							attributes: [{ format: "float32x3", offset: 0, shaderLocation }],
						})),
					},
					fragment: {
						module,
						entryPoint: "shade",
						targets: [{ format: "rg32uint" }],
					},
					primitive: {
						topology:
							mode === "wireframe"
								? "line-list"
								: mode === "point"
									? "point-list"
									: "triangle-list",
						cullMode: mode === "solid" ? "back" : "none",
					},
					depthStencil: {
						format: "depth32float",
						depthWriteEnabled: true,
						depthCompare: "less",
					},
				}),
			);
		}
		const quad = device.createShaderModule({ code: composition });
		this.screen = device.createRenderPipeline({
			layout: "auto",
			vertex: { module: quad, entryPoint: "screen" },
			fragment: { module: quad, entryPoint: "compose", targets: [{ format }] },
		});
		this.style = device.createBuffer({
			size: 48,
			usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
		});
		this.atlas = device.createTexture({
			size: [384, 320],
			format: "rgba8unorm",
			usage: GPUTextureUsage.COPY_DST | GPUTextureUsage.TEXTURE_BINDING,
		});
		const error = await device.popErrorScope();
		if (error) throw Error(error.message);
	}
	resize(columns: number, rows: number, width: number, height: number) {
		if (
			!Number.isInteger(columns) ||
			!Number.isInteger(rows) ||
			columns < 1 ||
			rows < 1 ||
			columns * rows > 160000
		)
			throw RangeError("Grid size");
		if (this.canvas.width !== width) this.canvas.width = width;
		if (this.canvas.height !== height) this.canvas.height = height;
		if (this.columns === columns && this.rows === rows) return;
		this.columns = columns;
		this.rows = rows;
		this.cells?.destroy();
		this.depth?.destroy();
		const device = this.device,
			size = [columns, rows];
		this.cells = device.createTexture({
			size,
			format: "rg32uint",
			usage:
				GPUTextureUsage.RENDER_ATTACHMENT |
				GPUTextureUsage.TEXTURE_BINDING |
				GPUTextureUsage.COPY_SRC,
		});
		this.depth = device.createTexture({
			size,
			format: "depth32float",
			usage: GPUTextureUsage.RENDER_ATTACHMENT,
		});
		this.compositionGroup = device.createBindGroup({
			layout: this.screen.getBindGroupLayout(0),
			entries: [
				{ binding: 0, resource: this.cells.createView() },
				{ binding: 1, resource: this.atlas.createView() },
				{
					binding: 2,
					resource: device.createSampler({
						minFilter: "linear",
						magFilter: "linear",
					}),
				},
				{ binding: 3, resource: { buffer: this.style } },
			],
		});
	}
	private updateAtlas(glyphs: readonly string[]) {
		const ramp = glyphs.join("");
		if (ramp === this.ramp) return;
		const ctx = new OffscreenCanvas(384, 320).getContext("2d");
		if (!ctx) throw Error("Glyph atlas unavailable");
		ctx.font = "bold 40px monospace";
		ctx.textAlign = "center";
		ctx.textBaseline = "middle";
		glyphs.forEach((g, i) => {
			ctx.fillText(g, (i % 16) * 24 + 12, Math.floor(i / 16) * 40 + 20, 24);
		});
		this.device.queue.writeTexture(
			{ texture: this.atlas },
			ctx.getImageData(0, 0, 384, 320).data,
			{ bytesPerRow: 384 * 4 },
			[384, 320],
		);
		this.ramp = ramp;
	}
	render(
		scene: ReturnType<Scene["snapshot"]>,
		camera: Camera,
		s: RenderSettings,
	) {
		const { width, height } = this.canvas,
			device = this.device;
		this.resize(s.columns, s.rows, width, height);
		this.updateAtlas(s.glyphs);
		if (!this.cells || !this.depth) throw Error("Missing GPU attachments");
		const vp = cameraMatrix(camera, (s.columns * s.cellAspect) / s.rows);
		const encoder = device.createCommandEncoder(),
			pass = encoder.beginRenderPass({
				colorAttachments: [
					{ view: this.cells.createView(), loadOp: "clear", storeOp: "store" },
				],
				depthStencilAttachment: {
					view: this.depth.createView(),
					depthLoadOp: "clear",
					depthClearValue: 1,
					depthStoreOp: "discard",
				},
			});
		this.names = [];
		const live = new Set<MeshData>();
		for (const { mesh, world, id } of scene) {
			if (!mesh) continue;
			live.add(mesh);
			const resource = this.meshes.get(mesh) ?? allocate(device, mesh);
			this.meshes.set(mesh, resource);
			const key = this.names.push(id);
			if (key > this.draws.length) {
				const buffer = device.createBuffer({
					size: 192,
					usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
				});
				this.draws.push({
					buffer,
					group: device.createBindGroup({
						layout: this.layout,
						entries: [{ binding: 0, resource: { buffer } }],
					}),
				});
			}
			const { buffer, group } = this.draws[key - 1],
				span = resource.high - resource.low;
			device.queue.writeBuffer(
				buffer,
				0,
				new Float32Array([
					...mul(vp, world),
					...transpose(inverse(world)),
					...s.lightDirection,
					s.ambient,
					s.diffuse,
					s.contrast,
					s.gamma,
					+s.invert,
					s.glyphs.length,
					key,
					resource.low,
					span ? 1 / span : 0,
					span ? (mesh.heightShading ?? 0) : 0,
					0,
					0,
					0,
				]),
			);
			const pipeline = this.pipelines.get(
				s.mode === "solid" && mesh.twoSided ? "double" : s.mode,
			);
			if (!pipeline) throw Error("Invalid mode");
			pass.setPipeline(pipeline);
			pass.setBindGroup(0, group);
			pass.setVertexBuffer(0, resource.positions);
			pass.setVertexBuffer(1, resource.normals);
			if (s.mode === "point") pass.draw(mesh.positions.length / 3);
			else {
				const indices =
					s.mode === "solid" ? resource.triangles : resource.wire();
				pass.setIndexBuffer(indices, "uint32");
				pass.drawIndexed(indices.size / 4);
			}
		}
		pass.end();
		for (const [m, r] of this.meshes)
			if (!live.has(m)) {
				r.destroy();
				this.meshes.delete(m);
			}
		while (this.draws.length > this.names.length)
			this.draws.pop()?.buffer.destroy();
		device.queue.writeBuffer(
			this.style,
			0,
			new Float32Array([
				...color(s.foreground),
				...color(s.background),
				width,
				height,
				s.glyphs.length,
				0,
			]),
		);
		const screen = encoder.beginRenderPass({
			colorAttachments: [
				{
					view: this.context.getCurrentTexture().createView(),
					loadOp: "clear",
					storeOp: "store",
				},
			],
		});
		screen.setPipeline(this.screen);
		screen.setBindGroup(0, this.compositionGroup);
		screen.draw(3);
		screen.end();
		device.queue.submit([encoder.finish()]);
		this.revision++;
	}
	private async read(x: number, y: number, w: number, h: number) {
		const device = this.device,
			stride = Math.ceil((w * 8) / 256) * 256;
		if (!this.cells || this.closed) throw Error("Frame unavailable");
		const buffer = device.createBuffer({
			size: stride * h,
			usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
		});
		try {
			const encoder = device.createCommandEncoder();
			encoder.copyTextureToBuffer(
				{ texture: this.cells, origin: [x, y] },
				{ buffer, bytesPerRow: stride },
				[w, h],
			);
			device.queue.submit([encoder.finish()]);
			await buffer.mapAsync(GPUMapMode.READ);
			const data = new Uint32Array(buffer.getMappedRange()),
				glyphIndices = new Uint32Array(w * h),
				ids = new Uint32Array(w * h);
			for (let i = 0; i < w * h; i++) {
				const offset = (Math.floor(i / w) * stride) / 4 + (i % w) * 2;
				glyphIndices[i] = data[offset];
				ids[i] = data[offset + 1];
			}
			return { glyphIndices, ids };
		} finally {
			buffer.destroy();
		}
	}
	async pick(x: number, y: number) {
		if (x < 0 || y < 0 || x >= this.columns || y >= this.rows) return null;
		const names = this.names;
		return names[(await this.read(x, y, 1, 1)).ids[0] - 1] ?? null;
	}
	async captureFrame() {
		const { columns, rows, revision: sceneRevision } = this;
		return {
			columns,
			rows,
			sceneRevision,
			...(await this.read(0, 0, columns, rows)),
		};
	}
	dispose() {
		this.closed = true;
		this.context?.unconfigure();
		this.device?.destroy();
		this.meshes.clear();
		this.draws = [];
	}
}
