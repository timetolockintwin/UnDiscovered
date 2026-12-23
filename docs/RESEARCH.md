# Research: Vercel guidelines + platform support (checked 2026-12-22)

## (a) Sources
- Guidelines, repo `vercel-labs/web-interface-guidelines` @ `434b7f9`, latest commit **2026-10-05** ("Add desktop overscroll guideline"; date from git clone):
  - https://raw.githubusercontent.com/vercel-labs/web-interface-guidelines/main/AGENTS.md (MUST/SHOULD/NEVER wording)
  - .../main/command.md (review checklist, no keywords) and .../main/README.md (long form)
- Support data: npm `@mdn/browser-compat-data` 8.1.14 (2026-12-17). Current stable: Chrome 159, Firefox 162, Safari 27.3.
- WebGL: github.com/mdn/content (`webgl_best_practices`, `requestAnimationFrame`, `webglcontextrestored`, `devicePixelRatio`), KhronosGroup/WebGL spec 1.0.
- NOT reachable from this session: https://vercel.com/design/guidelines (page may differ from the repo; unverified), developer.mozilla.org, unpkg.com, api.github.com for this repo.

## (b) Checklist
Unmarked = AGENTS.md, lightly condensed. `[cmd]` / `[readme]` = only in that file, which uses no keyword there.

### Animation
- MUST: Honor `prefers-reduced-motion` (reduced variant or disable); decorative loops must stop under it `[cmd]`
- MUST: Autoplay motion >5s alongside other content has pause, stop, or hide controls → **the canvas needs a visible Pause button**
- MUST: Animations interruptible and input-driven; autoplay only for muted, non-essential loops
- MUST: Animate compositor-friendly props (`transform`, `opacity`) only
- NEVER: Animate layout props (`top`, `left`, `width`, `height`)
- NEVER: `transition: all`; list properties explicitly
- MUST: Correct `transform-origin`
- MUST: SVG transforms on `<g>` wrapper with `transform-box: fill-box`
- SHOULD: Prefer CSS > Web Animations API > JS libraries
- SHOULD: Animate only to clarify cause/effect or add deliberate delight
- SHOULD: Choose easing to match the change (size/distance/trigger)

### Keyboard, focus, targets
- MUST: Full keyboard support per WAI-ARIA APG
- MUST: Visible, unobscured `:focus-visible` rings; sticky/fixed elements never cover focus
- NEVER: `outline: none` without visible focus replacement
- MUST: Hit target ≥24px (mobile ≥44px)
- MUST: Drag/swipe/pinch/path gestures have a tap/click and keyboard alternative unless essential (applies to canvas interaction)
- MUST: During drag, disable text selection
- MUST: If it looks clickable, it must be clickable
- MUST: `touch-action: manipulation` on controls
- SHOULD: Set `-webkit-tap-highlight-color` to match design
- SHOULD: Page bounce suppression: `overscroll-behavior: none` on `<html>` only inside `@media (pointer: fine)` (newest rule)

### Text input & buttons
- MUST: Mobile `<input>` font-size ≥16px
- NEVER: Disable browser zoom (`user-scalable=no`, `maximum-scale=1`)
- NEVER: Block paste
- MUST: `autocomplete` + meaningful `name`; correct `type`/`inputmode`; needs `<label>` or `aria-label` `[cmd]`
- SHOULD: Placeholders end with `…` and show example pattern
- MUST: Enter submits focused input
- MUST: Accept free text, validate after; don't block typing; trim values
- MUST: Keep submit enabled until request starts; then disable with spinner, keeping original label (only if a request exists)
- MUST: Errors inline next to field; on submit, focus first error
- MUST: Handle empty, short and very long input without breaking layout
- MUST: Polite `aria-live` for toasts/inline validation
- SHOULD: Autofocus only on desktop with a single primary input
- MUST: Icon-only buttons have descriptive `aria-label`
- MUST: Increase contrast on `:hover`/`:active`/`:focus`

### Structure, state, content
- MUST: URL reflects state (e.g. shareable seed/prompt/preset); Back/Forward restores scroll position
- MUST: Links are `<a>`; NEVER `<div onClick>`; native semantics before ARIA
- MUST: "Skip to content" link; hierarchical `<h1>`–`<h6>`; `scroll-margin-top` on headings
- MUST: Accurate `aria-label`; decorative elements (background canvas) `aria-hidden`
- MUST: `<title>` matches current context
- MUST: No dead ends; error states offer recovery
- MUST: `…` character, not `...`; SHOULD: curly quotes
- SHOULD: Avoid widows/orphans (`text-wrap: balance`)
- MUST: `font-variant-numeric: tabular-nums` for number comparisons; format via `Intl.NumberFormat`
- MUST: Non-breaking spaces in units, shortcuts, brand names (`⌘&nbsp;K`)
- SHOULD: `translate="no"` on brand names and code tokens
- Marketing pages use sentence case for headings & buttons `[readme]` (`command.md` says Title Case; README's marketing exception fits this page)
- Active voice, second person, specific button labels `[cmd]`

### Layout, theme, performance
- MUST: Respect safe areas (`env(safe-area-inset-*)`); no unwanted scrollbars
- MUST: Verify mobile, laptop, ultra-wide (50% zoom)
- SHOULD: Flex/grid over JS measurement
- MUST: Dark theme sets `color-scheme: dark` on `<html>`; SHOULD: `<meta name="theme-color">` matches page background
- MUST: Meet contrast, prefer APCA over WCAG 2 (check text over the brightest canvas frame)
- SHOULD: Layered shadows; semi-transparent borders; concentric nested radii (child ≤ parent); hue-consistent tints
- SHOULD: Avoid dark gradient banding
- MUST: Batch layout reads/writes; profile with CPU/network throttling; prevent CLS
- SHOULD: Critical fonts preloaded with `font-display: swap`
- SHOULD: Test iOS Low Power Mode and macOS Safari

## (c) Feature support (first stable version)
| Feature | Chrome | Firefox | Safari/iOS | Fallback |
|---|---|---|---|---|
| `animation-timeline: scroll()/view()`, `animation-range` | 115 | 159 | 26 | (Firefox only since 2026-10-27) Wrap in `@supports (animation-timeline: view())` + reduced-motion query; base style = final visible state |
| Same-document View Transitions | 111 | 144 | 18 | `document.startViewTransition ? document.startViewTransition(fn) : fn()` |
| `@property` | 85 | 128 | 16.4 | None needed; unsupported = value jumps, not tweened |
| `text-wrap: balance` | 114 | 121 | 17.5 | None needed (ignored) |
| `text-wrap: pretty` | 117 | **no** | 26 | None needed (ignored) |
| `linear()` easing | 113 | 112 | 17.2 | Declare `cubic-bezier()` first, then override |
| `@starting-style` | 117 | 129 | 17.5 | None needed (no entry animation) |
| `transition-behavior: allow-discrete` | 117 | 129 (partial) | 17.4 | None needed (instant toggle) |
| WebGL2 | 56 | 51 | 15 | `getContext` null → static CSS gradient |

All are usable as progressive enhancement; no JS polyfill needed. Fallback advice is my engineering judgement, not from a source. Animating a registered `@property` is not in the guidelines' transform/opacity allowance: keep it to small areas.

## (d) WebGL full-page canvas pitfalls
1. **Uncapped resolution.** MDN: render to a smaller back buffer and upscale via CSS size to trade quality for speed. `devicePixelRatio` also rises with page zoom. Suggested cap `min(dpr, 1.5–2)`, lower for heavy fragment shaders (numbers unverified; profile). Size via `ResizeObserver`, not per-frame layout reads; `devicePixelContentBoxSize` is absent in Safari.
2. **Rendering when unseen.** rAF pauses in background tabs in *most* browsers, but not for a canvas scrolled offscreen (latter: general knowledge, untested). Stop the loop via `IntersectionObserver`, the Pause button and reduced motion (draw one static frame).
3. **Context loss.** On `webglcontextlost` call `preventDefault()` (without it, no restore event) and cancel rAF; on `webglcontextrestored` recreate ALL programs/buffers/textures. Test with `WEBGL_lose_context`.
4. **Blocking GL calls.** `getError`, `getParameter`, CPU `readPixels` stall the main thread; never per frame. Compile and link all shaders first, check `LINK_STATUS` after (or poll `KHR_parallel_shader_compile`). Cache uniform locations (general knowledge, unverified).
5. **Time and context options.** Drive motion from the rAF timestamp, not frame count, or it runs faster on high-refresh screens; clamp delta after a pause (judgement). MDN advises against `alpha:false` (can be costly): output alpha 1.0. Use `highp float`; `mediump` often corrupts on mobile. `powerPreference` is only a hint.
