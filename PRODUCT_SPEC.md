# Product specification

## 1. Audience and positioning
Creative developers, ASCII artists, graphics students and hobbyists who want direct control over 3D-to-glyph rendering. Glyphnary is a creation tool, not a general-purpose game engine, CAD editor or photorealistic renderer. The default experience opens an example cube and makes its orbit and character density immediately discoverable.

## 2. Selected scope (v1.0)
Feature IDs remain stable throughout code, tests and roadmap. Each requirement must be demonstrated with actual implementation.
| ID | Requirement | Acceptance at release | Phase |
|---|---|---|---|
| GE-01 | Custom 3D pipeline | Indexed triangles transform, clip and rasterize in CPU backend without Three.js; overlapping meshes occlude correctly | P2 |
| GE-02 | Six built-in geometries | Cube, sphere, torus, cylinder, cone, plane; validated dimensions and subdivisions; normals and winding correct | P2 |
| GE-03 | Camera rotation and zoom | Mouse/touch orbit, zoom, pan, reset, focus selection; no pole flip or runaway zoom | P2/P3 |
| GE-04 | Depth buffer and directional lighting | Visible nearest surface wins irrespective of order for distinct depths; ambient + directional diffuse control; normal transforms correct | P2 |
| GE-05 | Adjustable glyph resolution | Presets plus editable columns/rows or auto-fit; grid independent of CSS pixels; bounded allocation | P3 |
| GE-06 | Custom character sets | Density-ordered presets and user-defined glyphs, safe validation, space preserved and previewed | P3 |
| GE-07 | Solid, wireframe, point modes | Each mode projects correct primitives, uses shared clipping/depth rules and works in both backends | P3/P7 |
| GE-08 | PNG and ASCII export | PNG contains viewport artwork at chosen size; TXT preserves exact row spacing and line breaks; true frame data, no UI chrome | P4 |
| GE-09 | Responsive interface | Desktop editor, tablet layout and usable touch viewport on narrow screens; keyboard accessibility | P3 |
| GE-10 | 3D model importing | Local OBJ/STL/glTF/GLB within documented limits; validated primitives/transforms; useful errors without scene corruption | P4 |
| GE-11 | Interactive terrain | Seeded heightfield, live parameter controls, reproducible mesh; stale worker results discarded | P6 |
| GE-12 | Animated GIF export | Explicit duration/FPS/size, deterministic frame schedule, looping, progress, cancel; restores editor state | P4 |
| GE-13 | GPU backend | WebGPU hardware depth with glyph atlas, shared contract and tested CPU fallback, no per-frame CPU readback | P7 |
| GE-14 | Physics | Fixed-step gravity, static/dynamic/kinematic bodies, colliders, friction/restitution, play/pause/reset, terrain contact | P8 |
| GE-15 | Multi-object scene editor | Create/rename/select/duplicate/delete/reparent, transform, hide/show, undo/redo, save/load scene | P5 |

Supporting work (not separate primary features): portable scene package, accessibility, debug metrics, resource lifecycle, error recovery, documentation. P4 GIF may initially animate a camera orbit; P8 adds replayable physics capture. P4 import places assets in the internal scene model; P5 exposes general multi-object editing.

## 3. Workflows
1. Explore: open default example → orbit and zoom → switch rendering mode → customize palette and resolution.
2. Create: add primitive/import model → select in hierarchy or viewport → transform → arrange objects → save scene.
3. Terrain: add heightfield → enter seed/settings → receive preview → commit generation → optionally attach static collider.
4. Simulate: assign bodies/colliders → play → pause/reset → inspect objects → optionally capture animation.
5. Export: choose format → preview dimensions, timing and limits → generate asynchronously → download or cancel.

## 4. Product rules
- New scene defaults: one centered cube, camera looking at origin, solid ASCII, 100×60 logical cells (auto-fit option), dark background, ambient .25 and diffuse .75. Default density ramp is ASCII space through '@' (see RENDERING.md).
- One scene-wide directional light in v1.0; no arbitrary light object multipliers. Supports per-object color/visibility and optional rendering-mode override in P5; global character set and grid.
- Object transforms use metres (arbitrary scene units), radians internally, degrees in UI. Scale must be positive and nonzero in editable transforms; imported reflected matrices may be baked into geometry with winding correction. Hierarchies reject cycles.
- Preserve user work on failed import/export/device loss. No destructive changes without confirmation or undo.
- Offline/local compute by design; imported assets never sent to external processing. First web visit needs network to load app; offline reload is not guaranteed until an explicitly implemented service worker.
- No account/login, paid services, collaboration, remote rendering, mesh sculpting, texture/PBR shaders, skeletal animation, soft bodies, procedural vegetation or MP4 export in v1.0.
- GPU is acceleration, not a separate feature set. UI explicitly labels active backend and reason for fallback.

## 5. Quality targets (provisional; test rather than advertise)
Baseline desktop: 120×80 grid at 30 fps CPU, 240×160 at 60 fps GPU, on reference scene (TESTING.md). Target interactive controls under 100ms excluding expensive computation; use visible pending state for worker tasks. Support mobile at reduced limits, not guaranteed desktop throughput. WCAG-oriented contrast, keyboard focus, reduced motion and no color-only state.

## 6. Definition of release
All 15 IDs implemented and checked against tests/manual acceptance; unsupported formats/capabilities have clear error states. Every platform claim backed by a recorded test. No known blocker or data loss; any lower-priority issue documented. User explicitly approves release scope changes.
