# Development workflow

Node 24 and pnpm 11.25.0. Run pnpm install --frozen-lockfile, then pnpm dev. Browser automation scripts are still planned.

## Bootstrap
- Git, actively supported Node.js LTS compatible with selected Vite, pnpm pinned via packageManager field. Pin Node version in .nvmrc or equivalent; set engines in package.json.
- Initialize root private package, pnpm-workspace.yaml, tsconfig base, per-package exports and strict TS (no unchecked indices where practical).
- Add dependencies incrementally with exact tested lockfile, avoid unrelated installs. Prefer browser-native APIs. Configure React + Vite + Zustand + styling, lint/format, Vitest and Playwright.
- Use relative/workspace imports; do not access private files of another package. Never expose credentials via frontend or commit .env. No backend keys required.
- Expected scripts: pnpm dev, pnpm build, pnpm lint, pnpm format:check, pnpm typecheck, pnpm test, pnpm test:e2e. P1 defines and verifies actual commands. pnpm install --frozen-lockfile after lock exists.

## Working routine
1. Sync main and inspect AGENTS.md, roadmap and existing changes.
2. Pick next smallest task, create feat/pN-topic branch; define acceptance and required tests.
3. Implement engine logic before its UI; tests around behavior and regressions.
4. Run relevant checks, build and inspect browser visually; test mobile if affected.
5. Update docs/roadmap/changelog only based on actual evidence.
6. Create PR with summary, GE IDs, results, UI evidence and known limitations. Never force push or overwrite user commits.

## Conventions
Pure math functions, meaningful units/axis names, immutable published mesh arrays, no implicit coordinate convention conversions. Avoid any; narrow unknown at boundaries. Use explicit error classes/codes and user-readable messages. Prefer small focused commits. No hardcoded fake stats or placeholder actions. Use constants in one limits module; tests verify limits. All browser event handlers/workers/RAF must be cleaned up. Keep core free of DOM. Comments explain invariants, not obvious lines. Add tests before cross-cutting refactor.

## Recommended commit format
docs: establish planning baseline; feat(core): add quaternion math; fix(renderer): clip near-plane fragments; test(import): reject invalid indices. PR checklists use task IDs and actual output. Keep package versions private (0.x throughout development) until intentional release; don't publish to registry without explicit authorization.
