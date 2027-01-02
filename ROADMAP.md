# Development roadmap

WebGPU preview implemented. Physical GPU verification remains open. Benchmark and persistent visual fixtures pending. Estimate 16+ weeks at ~15–20 hours/week for one developer. Calendar is a planning estimate; advance by exit gates, not dates. GPU parity, robust imports and physics may add substantial time. IDs refer to PRODUCT_SPEC.md.

## P1 · v0.1.0 · Foundation · Week 1
- [x] P1.1 Set up private pnpm workspaces, strict TypeScript, Vite/React, lint/format/test scripts, CI, ignore files.
- [x] P1.2 Implement typed Vec3, Vec4, Mat4 and quaternion with tested conventions, inverse/transpose.
- [x] P1.3 Implement mesh validation, scene/entity registry, TRS and parent transforms.
- [x] P1.4 Implement camera view/projection, render settings and backend contracts.
- [x] P1.5 App shell, engine lifecycle and resize/input hooks; temporary diagnostics clearly marked.
Exit: fresh install/build/typecheck/test succeed; matrix/camera/scene fixtures pass. No fake 3D output. Docs updated for actual dependencies.
## P2 · v0.2.0 · CPU 3D · Weeks 2–4 · GE-01/02/03/04
- [x] P2.1 Rotating cube: positions/index normals and clip transform; triangle clipping/trivial reject tests.
- [x] P2.2 Implement cell-space triangle coverage, depth and entity ID buffer; fixture near/far triangles and shared edges.
- [x] P2.3 Ambient/directional diffuse, normal matrix, glyph quantizer and Canvas presenter.
- [x] P2.4 Generate sphere, torus, cylinder, cone and plane; geometry tests and primitive selector.
- [x] P2.5 Orbit, pan, zoom, reset and projection, fit object; mouse inputs.
- [ ] P2.6 Performance baseline, static dirty rendering, CPU capture contract.
Exit: 6 shapes render visibly as real glyphs; depth order and clipping verified; no reliance on off-the-shelf 3D renderer.
## P3 · v0.3.0 · Glyph playground · Weeks 5–6 · GE-03/05/06/07/09
- [x] P3.1 Grid resolution/manual-auto, glyph aspect, density ramp validation/presets and font metrics.
- [x] P3.2 Solid/line/point paths with shared depth, clipping and mode selector.
- [x] P3.3 Lighting, postprocess, colors, camera settings controls.
- [x] P3.4 Responsive panels, touch camera, accessible navigation and error states.
- [ ] P3.5 Visual fixture and viewport regressions, measured performance dashboard.
Exit: all controls update real frame; 360px layout, touch gestures, mode/charset/depth tests pass.
## P4 · v0.4.0 · Import and export · Weeks 7–8 · GE-08/10/12
- [x] P4.1 Asset worker and budget validation; OBJ/STL parsers and parser fixtures.
- [x] P4.2 glTF/GLB static subset + hierarchy and companion files; unsupported feature warnings.
- [x] P4.3 Upload UI, atomic import, cancellation, model stats and fit.
- [x] P4.4 TXT/PNG capture and export, isolated frame composition.
- [x] P4.5 GIF orbit animation, worker encoder, progress/cancel, limits and decode checks.
Exit: supported fixtures import safely, three downloadable formats validated, failed jobs do not change scene.
## P5 · v0.5.0 · Scene editor · Weeks 9–10 · GE-15
- [x] P5.1 Command model, hierarchy, entity selection/picking and CRUD.
- [x] P5.2 Transform inspector, multi-select, visibility, reparent validation.
- [x] P5.3 Transform gizmos, history batching, undo/redo.
- [x] P5.4 Versioned portable scene serialization; IndexedDB autosave and recovery.
- [x] P5.5 Multi-object example and round-trip/corrupt-file tests.
Exit: multi-object scene editable, saved/reloaded including assets; undo/redo and picking verified.
## P6 · v0.6.0 · Terrain · Week 11 · GE-11
- [x] P6.1 Deterministic noise/fBm, heightfield mesh, normals and reproducibility tests.
- [x] P6.2 Worker preview/regeneration, seed/settings inspector, cancellation/latest-job guard.
- [x] P6.3 Scene integration + serialization, multi-object terrain example.
Exit: repeated same seed/settings produces same geometry; UI remains usable during generation.
## P7 · v0.7.0 · GPU · Weeks 12–14 · GE-13
- [x] P7.1 Feature detect, initialize device, shared backend factory and switching with fresh canvas as needed.
- [x] P7.2 WGSL pipelines, vertex/uniform buffers, depth attachments, all modes.
- [x] P7.3 Glyph atlas, luminance mapping/composition and resource caches.
- [ ] P7.4 Pick/readback capture aligned bytes, PNG/TXT/GIF parity.
- [ ] P7.5 Device loss and CPU fallback, benchmark and test matrix.

Chromium SwiftShader passed all 18 geometry/mode checks, picking, depth ordering and export smoke tests. Full export comparisons and physical adapter benchmarks remain open.

Exit: real GPU path verified on capable machine; CPU parity within declared tolerances, no mandatory readback, forced fallback retains scene.
## P8 · v1.0.0 · Physics and release · Weeks 15–16+
- [ ] P8.1 Rapier WASM adapter, fixed-step loop, body/collider component configs.
- [ ] P8.2 Rigid-body interactions and static terrain collider, play/pause/step/reset UI.
- [ ] P8.3 Snapshot/replay GIF, clear runtime vs saved state, simulation fixtures.
- [ ] P8.4 Full feature/compatibility/performance audit, error/accessibility checks.
- [ ] P8.5 Production build, deploy preview, docs, license review, release notes.
Exit: each GE-01..15 passes acceptance; known limitations recorded; user approves release. Never mark a task complete without test evidence.

## Project management
One branch per milestone or smaller task (feat/p1-foundation, feat/p2-cpu-rasterizer). Each PR includes task ID, scope, tests and screenshots for UI changes. Do not merge unfinished branches solely to meet timeline. Keep deviations in ARCHITECTURE.md and changelog. If an implementation is blocked by missing capability or API, document it and propose choices rather than substituting a fake implementation.
