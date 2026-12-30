# UI/UX design

## Brand
**Glyphnary** — glyph + binary. Tagline: "Shape the world in characters." Repository slug glyphnary; proposed internal package scope @glyphnary (private workspace packages, not a claim of npm availability). Name is provisional pending formal trademark, domain and registry checks; preliminary exact-name web searches for software, GitHub and npm returned no matching indexed project before the user's repository was provided.

Original visual identity: dark graphite studio, restrained green accent and crisp monospace glyph viewport. Avoid mimicking any proprietary editor pixel-for-pixel. The editor is primary, not a marketing landing page. Logo idea: three offset character cells forming a dimensional corner; no external artwork required.

## Layout
Desktop ≥1200px: toolbar across top (project name, new/open/save, Add, export, backend status); left hierarchy 220–260px; central flexible viewport; right inspector 280–340px; compact status bottom (grid, frame time, FPS, triangle count, active backend). Panels resize/collapse, remember preferences. Toolbar actions labelled; icon-only actions have accessible names and tooltips. Empty inspector shows clear guidance. On 768–1199px collapse hierarchy via toggle, keep inspector optional. <768px viewport-first full-width, bottom sheet/tab for Scene/Render/Object controls, export dialog; no horizontal scroll, touch controls ≥44px, avoid overlapping viewport gestures. Support keyboard and portrait landscape.

## Tokens (initial)
| Token | Value |
|---|---|
| background | #0B100E |
| panel | #151B19 |
| elevated | #202824 |
| border | #35423A |
| primary text | #E8F0EA |
| secondary text | #A6B7AC |
| accent | #9FE3B2 |
| warning | #F3C86C |
| error | #FF9494 |
| viewport | #090D0B |
Spacing 4/8/12/16/24/32; radius 6–10px; typography system UI for editor, system monospace for artwork/settings numeric values. Verify contrast with actual states. Use type, spacing and alignment over decorative badges. Accent marks selection and primary action; never the only signal.

## Viewport
Artwork area shows a subtle axis orientation control (not exported) and selection gizmos when selected. Render modes in segmented control. Keep settings inspector available: grid (auto/manual; low/medium/high), char ramp, font size/aspect, lighting direction/intensity, contrast/gamma, color, background, projection, renderer. Show actual cell resolution and active backend. Input errors inline; disabled controls explain capability. Use preserve aspect fit when viewport changes; decide whether auto grid changes on resize and surface current rows/cols. On mobile, one finger orbit, two finger pinch/pan, tap select; pointer cancel safe. Prevent canvas touch scroll only inside viewport; page panels remain scrollable.

## Keyboard
Orbit and pan via accessible labelled camera buttons or keyboard arrows when viewport focused; +/- zoom; F focus; Home reset; W/E/R translate/rotate/scale (after P5); Delete remove selected with undo; Ctrl/Cmd+Z undo; Ctrl/Cmd+Shift+Z redo. Escape cancels interaction/dismisses modal. Suppress shortcuts in text inputs; do not intercept browser shortcuts unless implementing the action. Provide camera forms for precise controls; no keyboard trap. Use visible focus, accessible dialog and reduced motion preference; auto rotation off by default with reduced-motion enabled.

## States
First load: example cube and user controls; engine initializing message while loading. Empty scene: Add object CTA, still render background. Import/terrain/export: progress with cancel; preserve previous scene until commit. Invalid file: clear format/reason/recovery. WebGPU unavailable: CPU active, explain reason only on demand/notification. Device loss: pause then restore CPU; no data loss. No dead controls. Slow frame: show measured FPS and suggest lower grid settings; no auto degrading unless a toggled adaptive setting. Saving: show actual completion/error; quota prompts download. Mobile test at 360×800 plus tablet and desktop.

## Interface milestones
P1 shell (non-functional actions omitted or visibly disabled); P2 real viewport and camera; P3 controls/mobile; P4 import/export dialogs; P5 hierarchy/inspector/gizmos/history; P6 terrain controls; P7 backend/status; P8 physics transport and components. All UI backed by real engine state; no fake demos presented as implemented functionality.
