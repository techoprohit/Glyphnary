# Glyphnary

A browser-based, reusable 3D graphics engine and scene editor that renders 3D geometry as typographic glyphs. The engine is original: a software rasterizer is the reference implementation, and WebGPU is an optional accelerated backend. React is the editor shell, not the engine.

**Planning baseline:** 0.1.0-plan · 2026-12-30
**Repository:** https://github.com/techoprohit/Glyphnary

**Status:** v0.7 WebGPU preview. Run with Node 24 and pnpm 11.25.0 using `pnpm install --frozen-lockfile` then `pnpm dev`. Select a mesh, drag to orbit, Shift-drag to pan and scroll to zoom. Use the light slider to change shading.

## Product goals
- Create and inspect six procedural shapes, imported 3D assets and generated terrain in a single 3D scene.
- Render solid surfaces, mesh edges or mesh vertices as a configurable character grid with depth and directional lighting.
- Orbit, pan and zoom the camera; manage multiple scene objects; run rigid-body simulations.
- Export exact ASCII text, PNG images and animated GIFs; save portable scene projects.
- Work locally in the browser without mandatory accounts, backend services or external asset uploads.

## Start here
| Document | Authority |
|---|---|
| [PRODUCT_SPEC.md](PRODUCT_SPEC.md) | Feature IDs, scope and acceptance |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Package dependencies, data contracts, lifecycle |
| [RENDERING.md](RENDERING.md) | Math, CPU rasterization, glyph mapping, GPU parity |
| [DESIGN.md](DESIGN.md) | Editor UX, visual language, responsiveness |
| [FEATURES.md](FEATURES.md) | Geometry, imports, terrain, editor, export, physics |
| [ROADMAP.md](ROADMAP.md) | Ordered phases, tasks, exit gates |
| [TESTING.md](TESTING.md) | Verification, fixtures, performance methodology |
| [DEVELOPMENT.md](DEVELOPMENT.md) | Setup, coding conventions, CI and workflow |
| [OPERATIONS.md](OPERATIONS.md) | Persistence, limits, deployment and failure recovery |
| [AGENTS.md](AGENTS.md) | Instructions for implementation agents |
| [CHANGELOG.md](CHANGELOG.md) | Actual changes only |

## Planned stack
TypeScript, pnpm workspaces, Vite, React, Zustand, Tailwind CSS, Canvas 2D, WebGPU/WGSL, Rapier WASM, worker-based GIF encoder, IndexedDB, Vitest and Playwright. Select compatible pinned versions during bootstrap; do not claim dependency setup before installation. CPU is mandatory; WebGPU is optional at runtime. WebGL2 is deferred unless explicitly approved.

## Choosing a renderer

On HTTPS or localhost the editor tries WebGPU while CPU rendering remains available. The header shows the active backend. Choose **Renderer → CPU** for the reference rasterizer. If startup fails or the device is lost, the editor keeps the scene and shows the fallback reason. Choose **WebGPU** again to retry.

Solid, wireframe and point modes use the same camera, light and terrain controls. Thin lines and point coverage can vary by one cell across adapters. PNG and text exports read the displayed glyph grid on demand. PNG redraws those glyphs at export resolution. Animated GIFs use a CPU worker for a reproducible orbit. See [TESTING.md](TESTING.md) for the browser comparison and remaining hardware checks.

## Working with this repository
These files belong at the repository root. When implementation begins, consult AGENTS.md, select the next unchecked roadmap task, implement and test a vertical slice, then update the actual changelog.

## Licensing
Choose a project license before public release. Review dependencies, fonts and sample assets for redistribution rights; do not assume imported user assets can be redistributed.

## Glyph Studio controls
Choose Solid for shaded surfaces, Wireframe for triangle edges including diagonals, or Point for vertices. Edges and vertices are depth tested against their own mode. The grid fits the viewport by default. Adjust density or enable Fixed grid for independent columns and rows. Use sparse-to-dense characters including spaces. The last valid ramp stays active during edits. Reset appearance restores the palette, glyphs, grid and lighting.

Drag to orbit, Shift-drag to pan or use two fingers to pan and pinch. With the canvas focused use arrows to orbit, +/- to zoom and Home to reset.

## Import and export
Drop one model anywhere in the editor or use **Import model**. Select local BIN companions alongside a glTF file. The 50 MiB limit applies to the whole selection. OBJ polygon faces, ASCII and binary STL, and static uncompressed glTF 2.0 / GLB triangle meshes are supported. Node transforms are baked into fitted geometry. Imported materials, textures and authored normals are omitted. Normals are regenerated. Use a static export without animations, skinning or required extensions. Remote buffers are blocked.

Export snapshots the last displayed camera, grid and palette. Choose PNG for a high-resolution still (up to 4096 px long edge within 16 megapixels), TXT for the current grid with spaces preserved, or GIF for a looping camera orbit (up to 1024 px, 10 seconds, 30 FPS, 120 million cumulative pixels). A Unicode ramp produces UTF-8 text. Choose Classic for ASCII. PNG and GIF need browser support for OffscreenCanvas in workers. Cancel terminates the active job. All processing stays local.

## Scene editor
Add primitives or import a model to append it to the current scene. Select by clicking visible geometry or the hierarchy. Shift-click extends selection. Choose Move, Rotate or Scale and drag an X/Y/Z handle along its axis. Numeric fields accept local coordinates, degrees and positive scale factors. Multi-edit sets the selected component on every selected object. Rename changes the primary object. Parent changes keep local transforms. Hide affects descendants and Delete removes the subtree. Duplicate copies selected objects sharing mesh data.

Undo and Redo cover object edits (Ctrl/Cmd+Z or Ctrl/Cmd+Shift+Z). The two-object example replaces the current objects and can be undone. Save project downloads a self-contained .glyphnary.json file. Open project replaces the current scene after confirmation and clears edit history. IndexedDB stores the latest scene on this browser and origin after 800 ms of inactivity. Wait for “Saved locally” before closing. Save a project file for backups or to move between devices. Render exports omit the editor handles.

## Procedural terrain

Select **+ Add terrain** under Add object. The terrain joins the current scene as a separate object. Select its hierarchy row to edit it again. To add another terrain, first select a different object or click the empty viewport.

**Example — valley with two objects**

1. Choose **Load two-object example**. This replaces the scene and can be undone.
2. Click **+ Add terrain**, choose **Valleys**, and enter the seed `ridge-42`.
3. Set height to 5, grid divisions to 64, and height shading to 0.65. Orbit around the cube and sphere to inspect the slopes.
4. Save the project after generation finishes. Reopen it and select Terrain to continue editing.

Higher frequency packs more hills into the same area. Octaves add detail, persistence controls the strength of each additional octave, and lacunarity sets its frequency multiplier. Height shading blends directional light (0) with normalized local elevation (1). Presets retain seed and grid divisions. A 64 × 64 grid has 8,192 triangles. Higher settings can slow CPU rendering even though generation runs separately.
