# Opening animation: rules (checked 2026-12-22)
Tags: [A]=Vercel AGENTS.md, [C]=command.md, [R]=README.md (refetched today, quoted). [WCAG]=w3c/wcag repo. [LCP]/[LS]=W3C/WICG spec repos. [MDN]=mdn/content repo. [WD]=web.dev repo mirror (may be older than the live page).
[M]=measured: Chrome 159 headless, software GL, 1440x900, scratch copy of the site with the real Anybody font. [J]=my judgement. [?]=unverified.
web.dev, w3.org, developer.chrome.com and developer.mozilla.org were blocked here; their GitHub sources were read instead.

## a) Acceptance checklist (pass/fail)
1. Reduced motion: no opening, final hero on the first frame, still canvas. [A] "MUST: Honor `prefers-reduced-motion` (provide reduced variant or disable)"
2. Any scroll, key, click or tap ends it, with no input swallowed. [A] "MUST: Animations interruptible and input-driven; autoplay only for muted, non-essential loops"; [R] "Animations are cancelable by user input."
3. Opening ends in under 5 s. Pause motion is visible and works from the first frame, because the sea keeps moving afterwards. [A] "MUST: Autoplay motion >5s alongside other content has pause, stop, or hide controls"; [WCAG 2.2.2 A]
4. DOM keyframes contain only `transform` and `opacity`. [A] "MUST: Animate compositor-friendly props (`transform`, `opacity`) only"; "NEVER: Animate layout props (`top`, `left`, `width`, `height`)". So no `font-stretch`, `letter-spacing`, `filter` or `clip-path`. Canvas uniforms are outside this rule [J].
5. grep finds no `transition: all`. [A] "NEVER: `transition: all`—list properties explicitly"
6. Every scale or rotate has a deliberate origin. [A] "MUST: Correct `transform-origin` (motion starts where it "physically" should)"
7. SVG, if used: [C] "transforms on `<g>` wrapper with `transform-box: fill-box; transform-origin: center`"
8. DOM motion is CSS keyframes; no library. [A] "SHOULD: Prefer CSS > Web Animations API > JS libraries"
9. It says something about this site (the dive, the creature). [A] "SHOULD: Animate only to clarify cause/effect or add deliberate delight"
10. Scaled text moves by its wrapper. [R] "Scaling text can change smoothing. Prefer animating a wrapper instead of the text node."
11. Focus: nothing takes focus. Tab mid-opening shows a ring on a visible, uncovered control. [A] "MUST: Visible, unobscured focus rings"; [C] "Sticky headers/footers/overlays must not cover the focused element"
12. CLS of the opening is 0. [A] "MUST: Prevent CLS"; [A] "MUST: Skeletons mirror final content to avoid layout shift" (the start frame has the final layout)
13. No sideways scrollbar at 360, 700 and 1440 px on any frame. [A] "MUST: Avoid unwanted scrollbars; fix overflows"
14. `theme-color` matches the page's top colour on the first and last frame. [A] "SHOULD: `<meta name="theme-color">` matches page background". It is #2fc4cf at the top, so a dark start must change it too.
15. Font: [A] "SHOULD: Critical fonts: `<link rel="preload" as="font">` with `font-display: swap`"; [C] "Add `<link rel="preconnect">` for CDN/asset domains". Today: preconnect and swap yes, preload no.
16. No spinner, percentage or "Loading…". If one is ever added: [R] "short show-delay (~150–300 ms) & a minimum visible time (~300–500 ms)"
17. Flashes: at most 1 light-dark-light pair in the whole opening [J, stricter]; the limit is 3 in any second. [WCAG 2.3.1 A] A flash is a pair of opposing changes of ≥10% of maximum relative luminance with the darker state <0.80. Small-area exemption: 341x256 CSS px block, 25% of any 10° field. No saturated red pulses. One dark-to-light rise is not a flash.
18. With JS off, a script error or no WebGL2, the hero text is still visible: base CSS is the final state. [J; SPEC.md "never hidden"]
19. Hydration rules [A/C] cover inputs and dates only. Nothing applies here except not clearing the saved draft.
WCAG 2.3.3 (AAA) covers motion triggered by interaction. An automatic opening falls under 2.2.2, but skip-on-scroll must not start new motion under reduced motion.

## b) Budgets
- Total 2.0 to 2.8 s, hard stop 3 s. Skip settles in ≤200 ms [J].
- H1, intro text and button readable by 1.0 s; header and Pause from frame 1 [J]. LCP ≤2.5 s [WD "good"].
- CLS: 0 from the opening, <0.02 with font swap [J]; "good" is ≤0.1 [WD]. Font wait ≤300 ms, then start with the fallback [J].
- Main thread: no opening-caused task >50 ms [J, long-task definition]; no layout reads per frame. Test at 4x CPU slowdown. Software GL here gave a 740 to 760 ms task even without an opening, so judge this on a real GPU [M].

## c) State logic
PLAY only if all are true: navigation type is `navigate`; no `location.hash`; not reduced motion; `sessionStorage` has no "opened" flag; `scrollY` is 0.
- Decide in a small inline `<head>` script that sets a class before first paint. app.js is a deferred module: too late, the finished hero can flash first [J].
- `scrollY` is not enough. In `<head>` it read 0 even on reload and Back; in the module it read 3000 on those, but still 0 for `#lab`, which scrolled later [M]. Test hash and navigation type first.
- Set the flag when it starts. sessionStorage is per tab, survives reload, and can throw: use try/catch [MDN]. If storage throws, play. OWNER'S CHOICE: with this flag a reload shows no opening; test in a new tab.
- Hidden tab: hold on the first frame, start at the first `visibilitychange` to visible. Most browsers stop rAF in hidden tabs [MDN]; CSS animation time may still run there [?].
- bfcache: `pageshow` with `persisted` true means finish at once, never replay. Timers and state resume where they stopped [WD].
DURING: `wheel`, `touchstart`, `pointerdown`, `keydown`, `scroll`, hash change, Pause, reduced motion switched on, or resize → `finish()`, once.
- `finish()`: remove the class, set the creature to its normal place and genome, remove the listeners. Passive listeners, never `preventDefault`, no scroll lock, so the same click still follows its link and the same scroll still scrolls.
- `pointermove` does not finish it; the title's `swell()` waits until the end. Pause also leaves everything still. AFTER: no class, no `will-change`, no overlay left in the DOM.

## d) Pitfalls
- Opacity 0 text is not an LCP candidate [LCP, WD]. Fading the H1 in from 0 (1 s delay, 0.8 s fade) moved LCP to about 2.9 s; the untouched page was 72 ms [M]. Paint the H1 visibly on frame 1 and move it with transform. Starting at opacity .01 did count at first paint [M], but that games the metric, not the wait.
- `font-stretch` on visible letters: CLS 0.144, a fail [M]. Hidden by opacity 0 it scored 0 [M, LS], but still breaks rule 4. Fake the squeeze with `scaleX` on inline-block letters or do it in the canvas. The existing `#name` "assemble" keyframes and pointer swell already break rule 4; do not copy them.
- Transform alone never counts as a shift [LS], but `top` did: 0.060 [M]. Inline spans ignore transforms; making them inline-block only during the opening can shift layout, so keep it permanent. The transform-only letter test still scored 0.019, cause not isolated [M]: re-measure.
- Font swap alone scores 0.027 and moves the title's right edge 144 px [M]. That is a likely part of the "weird opening". A width-matched stand-in or a self-hosted, preloaded font fixes it. Google's font file URLs can change, so do not hard-code one [?].
- `document.fonts.ready` waits for every font; use `document.fonts.load('800 1em Anybody')` raced against the 300 ms cap, and catch rejection [MDN].
- Shaders: sea.js compiles and checks LINK_STATUS one program at a time, which can block. Start all compiles and links, then poll `COMPLETION_STATUS_KHR`; without the extension, check status after all links [MDN]. Mount took 10 to 16 ms here and the first draw was the slow part [M]; real GPUs may differ [?].
- Never tie text to the canvas being ready. An `alpha: false` canvas may show black before its first draw [?]: reveal it only after a frame is drawn. On load the creature also slides from centre (`pos` starts at 0,0,1) and bursts from dust: set the start pose explicitly.
- `backwards` fill plus a final-state base makes skipping safe; `forwards` can leave stale styles. `.still` sets `animation: none`, so that base must be right.
- `dt` is capped at 50 ms in sea.js, so slow devices run the canvas behind CSS time. Drive both from one start timestamp.
