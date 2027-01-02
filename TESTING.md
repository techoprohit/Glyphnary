# Quality and verification

Initial Vitest coverage includes transforms, camera and scene validation. The full matrix below is planned. Vitest for pure functions and state; Playwright for browser flows; GPU tests require actual hardware-capable browser or trusted software adapter with clear label. Headless fallback is not proof of GPU success.

## Test map
| Requirement | Minimum test |
|---|---|
| GE-01 | Matrices, clip six planes, shared edge coverage, degeneracy, perspective-correct normal interpolation |
| GE-02 | All 6 shapes index range, finite normals, outward winding, expected bounds, representative parameters |
| GE-03 | Orbit clamps, zoom bounds, camera reset/focus, aspect ratio, mouse/touch input |
| GE-04 | Two overlapping triangles in reversed order; ambient-only, aligned/opposing light, nonuniform scale normal |
| GE-05 | Resize buffers correctly; bounds protected; sphere stays visually round on changed grid/aspect |
| GE-06 | Ramp ends, single glyph, leading space, inversion, invalid clusters & unsupported widths |
| GE-07 | Golden fixture for solid, wire and point; edge/point clipping and occlusion across modes |
| GE-08 | Decode PNG dimensions & pixel sample; TXT exact rows/columns, trailing spaces and Unicode |
| GE-09 | Keyboard navigation, 360/768/1440 viewport, touch gestures, no horizontal overflow, focus dialog |
| GE-10 | OBJ negative index/ngon, ASCII/binary STL, GLB and local glTF; corrupt/out-of-budget rejection |
| GE-11 | Seed A twice identical buffers, seed B different, normals, worker cancel/latest job |
| GE-12 | Decode GIF frame count, dimensions, timing and loop; cancellation and unchanged scene |
| GE-13 | Backend capability probe, real draw, CPU/GPU frame comparison, capture and forced device loss |
| GE-14 | Drop and settle, terrain contact, pause/reset, collision settings, fixed update under varied RAF |
| GE-15 | CRUD, stable selection, transform/reparent cycle, undo/redo, scene+asset round trip and quota failure |

## Fixtures
Use original procedural objects and minimal authored OBJ/STL/glTF assets; malformed fixtures generated in tests; no external copyrighted assets. Store scene fixtures with version, seed, camera and exact ramp. CPU frame snapshots compare glyph indices, not browser font anti-aliasing; browser image tests compare appropriate tolerances with fixed viewport, loading fonts before render. GPU parity tests use interior cells with known quantization margin, allow 1-cell silhouettes and float boundary differences; compare occlusion and projection quantitatively. Record test seeds. No updating golden snapshots to conceal regressions.

## Benchmark protocol
Record OS, browser version, CPU/GPU, power mode, renderer mode, DPR, logical grid, triangle count, number of visible objects and commit SHA. Reference scene: default torus (32×16), sphere (32×16), cube, plane (approx 2,000 triangles; record actual mesh counts), fixed orbit at 120×80 CPU and 240×160 GPU. Warm up 5s, sample 20s, repeat 3 times. Collect frame time p50/p95/p99, FPS median, dropped frames, JS heap when available, estimated resource bytes; distinguish CPU submission from GPU completion. Targets 30 FPS CPU and 60 FPS GPU, ordinary editor command response <100ms (excluding async); not guaranteed. Include stress cases terrain N=128, 25 objects, imported 100k triangles. Low FPS is not failure if clearly warned and default baseline meets gate. Benchmark user's RTX 2050 laptop if available; don't pretend measured remotely. Test continuous render then static idle (RAF can remain scheduled, render count should stop).

## CI and manual
For each PR: install frozen lockfile, format/lint, typecheck, unit, browser build, Chromium CPU smoke, relevant integration. Normalize screenshots. GPU tests tagged and reported skipped when unavailable. Release verify Windows Chromium/Edge, Firefox CPU fallback, Safari where accessible, Android/iOS touch if available. Record exact untested environments and limitations. Test export failure/cancel, malformed files, context lost, quota failure, resize and background-resume. Report actual command exit codes; never count skipped tests as passes.

## P4 verification
Run pnpm test for polygon triangulation, malformed references, remote URI rejection and text spacing. Browser smoke procedure: select one triangle in ASCII and binary STL, a glTF with a separate BIN, a GLB and an OBJ. Load a bad index and confirm the previous model remains. Drop an OBJ on the canvas. Select Torus, export all formats and decode downloads. Check rectangular text, PNG long edge, GIF frame count, motion and repeat flag. Start another GIF and cancel before completion.

## P5 browser smoke
Pick the cube, drag X in Move, Rotate and Scale, undo once per drag and compare numeric values. Rename, add a sphere, reparent, duplicate, delete, undo, redo and toggle visibility. Append OBJ and save. Reload after local save and open the downloaded project over a changed scene. Verify all three items return. Check widths 360, 768 and 1440.

## P6 terrain
Unit tests check repeatable buffers, different seeds, normals, grid counts, flat height, bounds and project round trips. Chromium workflow: add terrain alongside the default cube, change presets, replace the seed twice, cancel another edit, verify height shading changes canvas output, save and compare mesh assets after refresh and after opening the JSON. Check undo and viewport widths of 360, 768 and 1440 CSS pixels.

## v0.7 browser regression check

Run `pnpm dev` on localhost and execute this in the browser console.

```js
console.table(await (await import('/src/gpu-check.ts')).checkGPU())
```

The check requires WebGPU. It compares six shapes in three modes at 121 × 79, exercises padded readback and single-cell picks, then changes the grid and ramp and checks overlapping cubes in both draw orders. Coverage counts occupancy differences and tone counts glyph differences on occupied cells. Every differing occupied cell must have a counterpart within one cell. The solid smoke threshold is 0.2% combined differences across the grid. Inspect line and point counts separately because native line rasterization differs from CPU edge sampling.

Chromium 158.0.8127.0 on Linux SwiftShader with Vulkan passed the 18 cases. Maximum solid difference was 18 cells on the torus. The browser downloaded TXT, PNG and GIF files. Destroying the active device triggered CPU fallback. These checks do not measure physical GPU throughput or verify every exported pixel. Run the reference benchmark above on physical hardware before release.
