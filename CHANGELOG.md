# Changelog

## v0.7 WebGPU preview
- Added depth-tested solid, wireframe and point pipelines, terrain shading, cached mesh buffers and glyph atlas composition.
- Added renderer switching, CPU recovery, asynchronous picking and GPU grid capture for PNG and text. GIF orbits continue to run in the CPU worker.
- Added browser comparison fixtures for six shapes and occlusion. Physical adapter validation remains open.

## Planning baseline — 2026-12-30
- Selected Glyphnary as working brand for the original Glyph Engine concept.
- Defined all 15 selected features with acceptance IDs and eight development phases.
- Documented modular engine/scene editor architecture, CPU rasterization, GPU backend, model loaders, terrain, physics, export, UX, persistence and tests.
- No runtime implementation, dependencies, tests, performance benchmarks or deployment yet.

## Unreleased
- Added workspace, CI, core math, scene registry, camera projection diagnostics and four Vitest tests. Renderer lifecycle integration remains open.

## CPU studio · 2027-01-02
- Added six procedural meshes, clipped CPU depth rendering, lighting, camera controls and nine tests. Performance baseline pending.

## Glyph Studio · 2027-01-02
- Added clipped wire and vertex rendering, variable grid, glyph presets and custom ramps, palette and tone controls, keyboard navigation, pinch and pan. Added six tests.

## v0.4 · 2027-01-02
- Added local model picking and drop, fitted multi-mesh geometry, PNG, UTF-8 glyph grids and configurable looping GIF exports.
- Worker jobs support cancellation. GIF shows frame progress. Other jobs use an indeterminate progress bar.

## v0.5 · 2027-01-02
- Added hierarchy, inherited visibility, multi-selection, ID-buffer picking, editable local transforms, draggable axis handles, duplicate, rename, subtree deletion and 100-step object history.
- Added portable scene files with embedded meshes and browser-local IndexedDB autosave. Imported meshes remain grouped per source file.

## v0.6 · 2027-01-02
- Added a seeded Perlin terrain generator, Mountains, Valleys and Foothills presets, cancellable worker generation and editable terrain in existing scenes.
- Added height shading for solid, wireframe and point rendering. Project files include versioned generation settings and the fitted mesh.
