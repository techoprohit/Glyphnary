# Operations, persistence and risk

## Deployment
Static HTTPS app from apps/web after build (Vercel or Cloudflare Pages; choose during P8). Configure SPA fallback if routing used, serve WASM with correct MIME, cache immutable hashed assets, avoid caching stale HTML. No server API/auth/database required. WebGPU requires secure context/capabilities; CPU always works when Canvas 2D available. No external model retrieval. No analytics by default. Worker scripts and WASM served same origin; enable cross-origin isolation only if an actual dependency needs it; don't promise SharedArrayBuffer.

## Scene format and storage
Project file .glyphnary.json, schemaVersion=1. Contains scene name/ID, entities/parent IDs/components/TRS, camera/settings, asset IDs with mesh data (typed numeric arrays encoded compactly as base64 little-endian bytes with length/type and checksum optional), generation descriptors (version/seed), format metadata. Reject invalid IDs, cycles, non-finite data, unknown required versions, inconsistent array lengths or over-budget allocations. JSON self-contained for supported mesh assets; no absolute paths or remote dependencies. Export/import transaction validated before replacing scene. Save to IndexedDB (projects, immutable assets, metadata), autosave debounce ~1s after committed change. Keep last good revision until transaction completes; autosave failure UI offers portable download; no silent failure. Do not assume local data survives browser cleanup/private mode. Migration pure and tested, copy original before migration; newer unsupported version read error rather than mutate. Save physics configuration and initial transforms, not ephemeral simulation frame unless explicitly committed.

## Provisional resource limits
Set centrally; display and validate before allocation. Reassess after benchmarking.
| Resource | Initial hard limit |
|---|---|
| Logical cells | 160,000 total, 10–800 columns/rows |
| Scene objects | 200 |
| Input asset bytes | 50 MiB per import batch |
| Triangles | 250k per mesh, 500k per scene |
| Terrain grid | 256×256 quads |
| Glyph ramp | 1–128 supported graphemes |
| PNG | 4096×4096 max, ≤16MP |
| GIF | ≤30 FPS, ≤10s, ≤1024×1024, ≤120MP cumulative pixels |
| Undo | 100 commands, additionally memory bounded |
| Estimated decoded mesh buffers | 128 MiB combined, lower on constrained device |

Respect device-specific maxTextureDimension and GPU allocation limits; reject with helpful message, not crash. Worker cancel and resource cleanup mandatory. Exports check cumulative cost before starting, use bounded queues.

## Risk register
| Risk | Mitigation |
|---|---|
| CPU raster performance | dirty renders, typed arrays, cached edges, lower grid/density; profile before optimization |
| GPU incompatibility / device loss | feature detect, preserve scene, CPU fallback, manually test |
| CPU/GPU mismatch | shared conventions, fixture parity, documented tolerance |
| Large/malformed imports | byte/count budgets, safe parsing, workers, atomic commit |
| Font/Unicode width | measured monospace cells, validate clusters, wait font ready |
| Physics unstable | fixed step, clamp dt, shape restrictions, paused edits |
| GIF memory pressure | caps, worker incremental encoding, cancel and clean up |
| Browser data loss | transaction/autosave and portable download; explain browser limits |
| Scope creep | phase gates, deferred feature list, decision records |
| Brand/dependency rights | verify trademark/domain/package before publication and review licenses |

## Release runbook
Clean checkout, frozen install, all configured checks, build preview, smoke CPU and GPU/fallback, import/export and restore saved example; verify production HTTPS and response MIME; record tested browsers/hardware and known issues, approve deployment; tag only after verification. Rollback through hosting provider to previous verified build; schema migrations should preserve old saved files or explicitly warn. No credentials or private models in logs. Diagnostic panel may show error category and hardware capability locally; opt-in export of diagnostics without asset data.
