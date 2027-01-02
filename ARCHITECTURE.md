# System architecture

## 1. Layers
```mermaid
flowchart TD
 UI[React editor] --> App[Application controller and commands]
 App --> Core[Core: math, scene, camera, engine]
 App --> Loader[Asset loader]
 App --> Terrain[Terrain worker]
 App --> Physics[Physics adapter]
 App --> Export[Exporter]
 Loader --> Core
 Terrain --> Core
 Physics --> Core
 App --> Renderer[Rendering contracts]
 Renderer --> Core
 Renderer --> CPU[CPU rasterizer]
 Renderer --> GPU[WebGPU renderer]
 CPU --> Glyph[Glyph mapping]
 GPU --> Glyph
 Export --> Renderer
```

Proposed monorepo:
```
apps/web/src/{components,features,stores,controllers,hooks,styles}
packages/core/src/{math,geometry,scene,camera,engine}
packages/renderer/src/{contracts,cpu,webgpu,glyph}
packages/asset-loader/src/{obj,stl,gltf,workers}
packages/terrain/src/{noise,heightmap,worker}
packages/physics/src/{world,colliders}
packages/exporter/src/{ascii,png,gif,scene,workers}
packages/shared/src/{errors,limits,validation}
tests/{fixtures,integration,visual,performance}
examples/
```
Use @glyphnary/* workspace names. shared has no dependencies; core depends only on shared. renderer, asset-loader, terrain and physics depend on core/shared. exporter depends on renderer/core/shared; web coordinates all. No package imports apps/web. Renderer implementation may use browser APIs, but core is platform independent. No React, Zustand or DOM dependencies in core. Libraries are loaded lazily when needed. No requirement to create empty packages before the corresponding phase.

## 2. Domain contracts (design, not implemented)
```ts
type EntityId = string;
type Vec3 = readonly [number, number, number];
type Quat = readonly [number, number, number, number]; // x,y,z,w
interface MeshData {
  positions: Float32Array; // xyz
  normals: Float32Array;   // xyz, same vertex count
  indices: Uint32Array;   // triples, within vertex count
  uvs?: Float32Array;     // optional, no texture shading in v1
}
interface Transform {
  translation: Vec3;
  rotation: Quat;
  scale: Vec3;
}
type RenderMode = "solid" | "wireframe" | "point";
interface SceneObject {
  id: EntityId;
  name: string;
  parentId: EntityId | null;
  visible: boolean;
  transform: Transform;
  meshId?: string;
  material?: { color: string; mode?: RenderMode };
  rigidBody?: RigidBodyConfig;
  collider?: ColliderConfig;
}
interface CameraState {
  target: Vec3; azimuth: number; elevation: number; distance: number;
  projection: "perspective" | "orthographic";
  fovY: number; orthoHeight: number; near: number; far: number;
}
interface RenderSettings {
  columns: number; rows: number; glyphs: readonly string[];
  cellAspect: number; mode: RenderMode;
  foreground: string; background: string;
  ambient: number; diffuse: number; lightDirection: Vec3;
  gamma: number; contrast: number; invert: boolean;
}
interface GlyphFrame {
  columns: number; rows: number;
  glyphIndices: Uint32Array;
  colors?: Uint8Array; // RGBA, if per-cell colors included
  sceneRevision: number;
}
interface RendererBackend {
  initialize(target: HTMLCanvasElement): Promise<void>;
  resize(columns: number, rows: number, pixelWidth: number, pixelHeight: number): void;
  render(scene: SceneSnapshot, camera: CameraState, settings: RenderSettings): void;
  captureFrame(): Promise<GlyphFrame>;
  pick(cellX: number, cellY: number): Promise<EntityId | null>;
  getCapabilities(): RendererCapabilities;
  dispose(): void;
}
```
SceneSnapshot, physics config and capabilities are finalized with tests at their phase; use explicit typed errors. Snapshot input is read-only and has stable mesh version and revision IDs. Mesh buffers are immutable after publication; share mesh IDs across duplicates. Renderer owns its internal depth, color, luminance and entity ID buffers; capture returns a stable copy of completed revision. A capture request after render must refer to that rendered revision, not a future changing scene. Use no UI-level dependency to access these buffers. Renderer may expose separate PNG composition utility in exporter.

## 3. Scene state and editing
Core owns authoritative scene graph (entities, mesh registry, transforms, light/camera). Editor store holds selection, panel state, render settings and command history, not a second copy of the mutable scene. Commands validate, apply atomically, increment revision and produce inverses. Group drag gestures into one undo transaction; clear redo on new command; cap undo history initially at 100 commands; retain referenced mesh resources until no longer reachable. Parent matrices multiply local TRS; effective visibility inherits parent. Reparent preserves local transform unless explicit world-preserving mode can safely decompose without shear. Reject illegal operations. Picking returns entity ID or null; latest request token prevents stale selection. Hover is optional. Stable object IDs independent of display names.

## 4. Frame lifecycle
RAF controller consumes input and queued commands, then advances physics in fixed steps (1/60s, clamp dt to .1s, max 5 steps/frame, drop excess backlog), updates world transforms, renders if dirty/animated, publishes throttled metrics (~4 Hz). Never put per-frame geometry or glyph arrays into React state. Pause simulation when tab hidden; reset time accumulator on resume. Renderer picks using last completed frame and tracks scene revision. Continuous drawing only for orbit animation, physics, manipulation or export; static scene draws on change. Worker generation carries revision/job ID, can cancel and ignore stale results. Async initialization has abort/disposal path.

## 5. Resource ownership
Asset registry owns meshes by ID; geometry edits replace mesh and bump version. Cache CPU derived edge data and GPU buffers per mesh version. Reference counts include scene, undo and active export snapshot. Worker transfer only buffers not shared with active scene. GPU resize recreates size-dependent attachments; dispose prior resources once no longer in use. Backend switch keeps core scene and uses a fresh canvas when canvas context type changes. Export owns isolated snapshot and disposes temporary renderer/encoder. Memory diagnostics estimate bytes from arrays/textures and resource counts.

## 6. Architectural decisions
- ADR-001 CPU reference first; repeatable correctness tests before GPU.
- ADR-002 cell-space rasterizer; output pixels do not define glyph grid.
- ADR-003 scene graph plus optional typed components, no heavyweight ECS framework.
- ADR-004 Rapier adapter; no bespoke rigid-body solver.
- ADR-005 local-first static web app; scene assets persist locally and via download.
- ADR-006 CPU fallback mandatory; WebGL2 deferred to avoid a third implementation.
- ADR-007 no server unless a separate requirement is approved.
- ADR-008 browser-compatible monorepo; pnpm workspace only initially, task runner added only if useful.

### ADR-009 · Local file processing
P4 keeps the file worker and shared canvas painter in apps/web/src. The worker uses Three.js STLLoader and GLTFLoader for decoding and transform baking, earcut for OBJ polygons, and gifenc for incremental encoding. The custom CPU backend renders every frame. Worker termination releases temporary buffers and object URLs. The v0.4 editor fits the whole import as a single selection, preserving relative transforms in baked vertices. Editable hierarchy is deferred to the scene editor.
