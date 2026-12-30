# Rendering specification

## 1. Conventions
Right-handed world: +Y up, camera looks toward local -Z. Column vectors and column-major Mat4 storage; multiplication order P × V × M × position. World positions/near/far in scene units; angles radians. Mat4 projection produces WebGPU-compatible clip volume: -w ≤ x,y ≤ w and 0 ≤ z ≤ w. Clip before perspective divide, reject non-finite input. NDC maps to grid x=(x_ndc+1)C/2, y=(1-y_ndc)R/2; grid origin top-left. Sample at (column+.5,row+.5). Depth NDC [0,1], clear depth=1 in both backends; nearest depth wins, strict less; fragments at exactly far depth are rejected. Equal-depth ties are first-drawn; stable scene ordering, no guaranteed ordering of truly coplanar faces. Use epsilon only for geometric degeneracy/normalization, not arbitrary depth comparisons. Projection aspect = columns*measuredCellWidth/(rows*measuredCellHeight). This prevents stretched spheres due to non-square glyphs.

Mesh winding CCW when viewed from outward face; viewport Y flip reverses signed screen orientation. Negative-determinant imported transforms must correct winding/normals. Plane is a two-sided mesh option; apply consistent normal flip for back-facing lighting. Default other solid meshes cull backfaces.

## 2. CPU pipeline
1. Validate/cache indexed mesh and unique undirected edges. Compute world matrices and normal matrices (inverse transpose of upper-left world 3×3). Reject singular transforms.
2. Compute camera view (lookAt) and perspective/orthographic projection. Transform vertices to clip space; preserve interpolants (normal and surface attributes).
3. Trivial reject via clip-plane masks; Sutherland–Hodgman clipping against six homogeneous planes for triangles; generate intersection attributes by t. Triangulate surviving convex polygon as fan. For edges use homogeneous segment clipping; discard points outside volume.
4. Divide by w; convert to cell coordinates. Cull depending on face orientation/mesh policy. For each triangle, compute clamped integer bbox; evaluate oriented edge functions with top-left ownership rule at cell centers. Ignore zero-area triangles.
5. Interpolate z_ndc linearly in screen barycentric weights. For normals use perspective-correct interpolation: interpolated attr = sum(lambda_i attr_i/w_i)/sum(lambda_i/w_i); renormalize; flat shading optional via face normal. Never interpolate clip z as if it were NDC depth.
6. Test depth; write entity ID and surface luminance/color only on pass. Compute Lambert light (direction vector surface-to-light). Handle missing normals at import by generating face/averaged vertex normals.
7. Map luminance to glyph index. Output into grid using monospace atlas or Canvas text. Empty cells use background and space independent of brightness inversion. Draw overlays (grid axis, selection outline, gizmos) after artwork; exclude overlays from exports.
8. Clear and reuse buffers each render; no per-fragment object allocation. Dirty scene redraw scheduling belongs to engine.

Buffers: depth Float32Array, glyph Uint32Array, luminance Float32Array, entity ID Uint32Array (0 background, stable frame lookup), optional RGBA8. Allocation O(C×R); initialize clear depth=1 for CPU/GPU parity. Keep dimensions and scene revision with frame data. For picking, background returns null even if object glyph is visually a space.

## 3. Lighting and glyphs
I = clamp(ambient + diffuse * max(0, dot(normal, lightDir)),0,1).
Postprocess: J = clamp((I-0.5)*contrast+0.5,0,1); J = pow(J,1/gamma); optional invert J=1-J.
Index = floor(J*(K-1)), K >= 1. Ramp ordered from visually sparse/dark to dense/bright. Preserve leading/trailing spaces; default: " .:-=+*#%@". User can invert ramp. Foreground/background color are visual composition, independent from glyph luminance quantization. Per-object foreground color allowed; global default inherited. Show glyph preview with actual measured density; optional auto-sort later, never silently reorder custom ramp.

Input segmentation uses Intl.Segmenter(granularity=grapheme) when available; fallback supports code points with explicit validation. Reject line breaks, controls, zero-width-only clusters, unsupported multi-cell widths. Permit ordinary space. 1–128 glyphs initially. Measure with chosen monospace font; unsupported/fallback glyphs display a warning and reject or use explicit fallback. TXT export retains graphemes, but terminal rendering may vary by font/wcwidth; guarantee grid in supported viewport, not all terminals. Ensure font ready before atlas or export. Font must be licensed or system font.

## 4. Modes and camera
Solid triangles fill cells. Wireframe draws unique indexed mesh edges, including triangulation diagonals; use clipped cell-space line rasterization with depth along segment, not drawing outlines of clipped polygons. Standard wire mode compares edges against other edges; hidden-line removal using depth prepass is optional after parity. Point mode plots projected original mesh vertices only (one cell per sample), depth tested. Document that wire/point reveal interior geometry absent a solid depth prepass; no promise of hidden surface removal everywhere. Per-object override shares depth across modes. GPU approximates same primitives; use canonical edge lists and point primitives or equivalent expansion, not arbitrary polygon outlines.

Orbit camera spherical offset, target fixed until pan. Clamp elevation to ±(pi/2-.01), distance to positive bounded scene range; zoom exponential; pan using camera right/up basis; use pointer capture, cancel on lost capture. Near>0, far>near; fovY [15°,100°]. Focus selected uses world bounding sphere. Orthographic zoom changes orthoHeight; reset restores initial or fit state.

## 5. GPU plan (P7)
- Detect navigator.gpu, adapter and device in secure context; catch failure. Feature detection not UA sniffing.
- Render low-resolution color/luminance texture plus depth attachment (depth32float when suitable), optionally entity ID r32uint attachment for picking. Use WGSL uniform matrices, normal matrices, light settings, material/primitive pipeline variants. Align uniforms/buffers to device limits. Cache mesh resources; cull with same conventions.
- Fullscreen composition pass converts cell luminance to shared glyph index then samples atlas with nearest/appropriate coverage filtering. Atlas contains approved graphemes rendered in identical font; use cell aspect and actual glyph metrics. Background for unoccupied cells independent of inversion. Keep frame data GPU-resident while displaying.
- Separate readback for capture/pick only: copy relevant texture/buffer into MAP_READ staging buffer using aligned row pitch (256-byte alignment for texture-to-buffer copies), wait, unpack padding, unmap/destroy. Capture must refer to exact rendered revision. GPU text export may compute indices via compute pass or map captured luminance using same JS quantizer; verify boundary tolerances.
- Handle device.lost and uncaptured errors, update diagnostics, dispose GPU resources, recreate canvas + CPU backend without losing scene. Let user retry manually. No infinite retry.
- Test backend parity for non-boundary interior cells and tolerate one-cell coverage differences near edges and quantization tolerance for shader float precision. Background, visibility, camera and transforms must agree. Compare depth ordering on safe separations. No GPU screenshot as a substitute for true glyph export.

## 6. Implementation order
Math and camera → clip tests → primitive rasterization → flat color depth cube → normals/light → glyph quantizer → modes → imported/terrain/multi-object → GPU. Include unit fixtures for near-plane crossing, shared-edge top-left rule, perspective interpolation, equal depth ordering and degenerate triangles.
