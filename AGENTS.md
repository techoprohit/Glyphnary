# Glyphnary coding agent instructions

Repository: techoprohit/Glyphnary. These instructions apply to the whole repository unless a narrower repository instruction supersedes them.

## Before coding
Read README.md, PRODUCT_SPEC.md, ARCHITECTURE.md, RENDERING.md, ROADMAP.md, TESTING.md; for relevant tasks also FEATURES.md, DESIGN.md, DEVELOPMENT.md, OPERATIONS.md. Check git status and existing implementation. Select requested task or next unchecked prerequisite; don't implement later milestones prematurely. Briefly state plan and acceptance. Never erase or revert unrelated user work.

## Non-negotiable architecture
- Core engine independent from UI; no Three.js/Babylon as primary renderer. Implement custom CPU rasterizer first. WebGPU consumes same scene contracts and may fall back to CPU; do not introduce WebGL unless approved.
- Follow right-handed +Y, -Z camera, column-major/PVM, [0,1] NDC depth. Clipping before divide. Validate typed arrays and use tested math.
- Grid resolution independent from display pixels; use real depth-tested glyph rendering, not static ASCII art, fake rotating image or screenshot converter.
- Keep rendering and physics loops outside React. State/commands atomic, async jobs revision-aware, workers/resources cleaned up. Preserve scene on failures.
- Every exposed control functions or is explicitly unavailable. No mock buttons/stats passed off as complete. Do not invent benchmark results.
- Local-first, no unrequested external APIs/uploads/auth. Enforce resource limits, safe parsing, and license checks. No secrets in Git.

## Task completion
Implement smallest complete slice, add tests, run actual lint/typecheck/test/build and relevant browser checks; report failures/skips. Update roadmap checkbox only when its gate passes, note actual change in CHANGELOG. Add ADR to ARCHITECTURE for contract deviations. Review diff, disclose compromises and known limitations; never delete tests or weaken checks merely to pass. Ask before major scope changes, releases, dependency publication or destructive repository operations. Use branch/PR for implementation; do not auto-merge to main without instruction. When only planning, do not scaffold application or mark implementation tasks complete.
