# Glyphnary

A browser-based, reusable 3D graphics engine and scene editor that renders 3D geometry as typographic glyphs. The engine is original: a software rasterizer is the reference implementation, and WebGPU is a later accelerated backend. React is the editor shell, not the engine.

**Planning baseline:** 0.1.0-plan · 2026-12-30
**Repository:** https://github.com/techoprohit/Glyphnary

**Status:** v0.4 Glyph Studio. Run with Node 24 and pnpm 11.25.0 using `pnpm install --frozen-lockfile` then `pnpm dev`. Select a mesh, drag to orbit, Shift-drag to pan and scroll to zoom. Use the light slider to change shading.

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

## First runnable milestone
After foundation checks, implement v0.2 rotating cube with clipping, visibility, depth, lighting and glyph output. Do not start terrain, physics or GPU before their prerequisites pass. See [ROADMAP.md](ROADMAP.md).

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
