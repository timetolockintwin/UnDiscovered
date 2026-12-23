# Motion research: the opening of Undiscovered (2026-12-22)
Evidence labels: **[F]** page fetched and read. **[S]** read only as a search-result summary (host blocked here: nngroup, tympanus, awwwards, debugbear). **[J]** my judgement or general knowledge, unverified.
Code notes come from reading the files. Nothing here was run, compiled or profiled; every GPU cost is an estimate.

## 0. Why the current load looks odd (likely causes, from the code; fix whichever concept wins)
1. `sea.js` starts `pos` at `[0,0,1]` and eases to `(0,.8,1.1)` at 2.2/s, so the animal slides up from mid-screen for about 1.5 s. The `lag` array also starts at 0, so its arms whip. **Snap `pos`, `at` and `lag` on the first `place()`.**
2. `swell(.5)` runs at load with a .5 s `font-stretch` transition, so the title wobbles for no visible cause. A late web-font swap can jump it again. Set the first swell with transitions off.
3. First `grow` starts with arms and reach at 0 and burst 1, while the animal also travels: two unrelated motions, no shared cause.
4. On a reload part-way down, `pos` in `app.js` runs from 0 to the restored depth, so gauge and water race. Snap on the first `dive`.
5. Slow start-up frames feed the `slow` quality governor, which can resize the canvas mid-opening. Ignore it for the first 2 s or so.
6. The CSS gradient and the WebGL water are different blues, so the swap may pop. Match the first WebGL frame to the CSS, or make the change itself the first beat.

## 1. Principles, with numbers
| Principle | Number to use here | Source |
|---|---|---|
| UI motion is short; big moves sit at the slow end | 100-500 ms; at 500 ms UI starts to drag. Applies to title, gauge and controls, not to the water | NN/g [S] nngroup.com/articles/animation-duration |
| Cinematic layers may run longer | Material scale: 50-600 ms standard, 700-1000 ms "extra long" | [F] github.com/material-components/material-components-android/blob/master/docs/theming/Motion.md |
| Enter decelerating, leave accelerating | in `cubic-bezier(.05,.7,.1,1)`, out `cubic-bezier(.3,0,.8,.15)` | same [F] |
| Small stagger, never wait for the previous item | at most 20 ms per item (Material 1); 50 ms in Flutter's example. 12 letters x 20 ms = 240 ms | [S] m1.material.io/motion/choreography.html, docs.flutter.dev/cookbook/effects/staggered-menu-animation |
| Overlap: shared start and ease, different lengths | Propagande: panel and logo both start at 1.4 s with expo.out, and run 1.6 s and 2.3 s | [S] tympanus.net/codrops/2026/11/20/further-together-inside-propagande |
| Bring the hero in before the exit ends | exit tweens overlap by 0.5-1.1 s | [S] tympanus.net/codrops/2025/12/02/two-portfolios-one-process-where-design-motion-and-code-come-together |
| Opening made in the engine, flowing into the page | Igloo Inc (Awwwards Site of the Year 2024): real-time intro that runs straight into the site | [S] awwwards.com/igloo-inc-case-study.html, rickcreates.com/design/r/2024-07-23-igloo-inc |
| One image, one idea | Title sequences set mood and anticipation; Dune (2021) barely moves | [S] result set led by lafilm.edu/blog/title-sequence-design; exact page not confirmed |
| Anticipation, overshoot, follow-through | about 80-150 ms of anticipation, 5-10% overshoot once, limbs settling 200-400 ms after the body | [J]; principles from Thomas & Johnston, found no sourced numbers |
| Cancelable, reduced variant, transform/opacity first, delight must be deliberate, pause control past 5 s | end by 2.8 s; any input fast-forwards | Vercel [F] github.com/vercel-labs/web-interface-guidelines |
| Text visible from the first paint | opacity 0 is not an LCP candidate until it paints | [S] web.dev/articles/lcp, debugbear.com/blog/opacity-animation-poor-lcp |
| No strobing | at most one bright peak (WCAG limit: three flashes in a second) | [J] w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold |

**What ages badly**
- Fake counters. One Codrops portfolio runs a 2.8 s counter plus a 0.8 s fade that tracks no real loading [S: tympanus.net/codrops/2024/04/24/case-study-gabriel-contassots-portfolio-2024].
- Replaying on every visit: "a toll gate". The same source says an intro needs a real readiness boundary, must not block navigation, and should be skipped for repeat visits and reduced motion [S: jargon-buster.sivaram.dev/motion-animation/preloader].
- Repeatedly met animations become roadblocks to content [S: nngroup.com/articles/animation-usability or /scroll-animations; the summary did not say which].
- Also [J]: scroll locks, a Skip button in place of real interruptibility, letters flying in from random directions, white flashes, logo-then-site as two separate films.

**Rules for any concept here**
- Start the clock on the first drawn WebGL frame, not at navigation: shader compile can stall start-up (registry.khronos.org/webgl/extensions/KHR_parallel_shader_compile [S]).
- Text, links and scroll work from t=0. Wheel, touch, key or pointer-down plays the remainder at about 4x; it does not cut.
- Full version once per session (`sessionStorage`, in try/catch). Skip it with a hash, a restored scroll position, `.still`, reduced motion or no WebGL2.
- Drive everything from one number, and multiply every added term by something that is exactly 0 at the end. That is the seamless handover.

## 2. Techniques in this codebase
Add one uniform `E` (seconds since opening; a large value when done) to HEAD and to the name list in `program()`.
| Effect | How here | GPU cost | Risk |
|---|---|---|---|
| Waterline crossing | WATER: height `h` = eased line + 2-3 sines; above it a pale sky, below it the existing water, and a bright meniscus `exp(-abs(q.y-h)*k)`. Over-under demos split per pixel the same way [S: github.com/EricEisaman/water-surface-breaking] | Very low, one branch | Low. Keep the sky pale so dark ink still reads |
| Refraction at the line | Offset `p` by the slope of `h` within about 8% of the line before computing rays and web | Very low | Low |
| Bubble veil, small | New mode `M == 4`: 150-300 points, rim + highlight from `gl_PointCoord`, rising at different speeds | Low; big points overdraw | Maximum point size varies by GPU: keep under about 64 px |
| Bubble veil, large lenses | WATER: hashed grid, 2 layers, own cell + 8 neighbours (method [S]: shadcn.io/shaders/soap-bubbles-2d-shader); bend `p` inside each | Medium, while it lasts | Phones: one layer, or points only |
| Caustic bloom | Multiply the existing surface web and `ray` by `1 + 1.5*pulse(E)` | None | Clipping to white; cap it |
| Condensing into form | Exists: `burst` drives `flow()`. Scale its displacement by about 3 during the opening only. Divergence-free flow avoids clumping (Bridson 2007 [S]: dneg.com/wp-content/uploads/2022/11/2007.pdf) | None: the dust is already drawn | `flow()` is iterated sines, so large steps may still clump; tune by eye |
| Title made of particles | Draw the h1 on a 2D canvas, sample ink pixels, upload as a float texture, `texelFetch` by `gl_VertexID`, mix into the body point. Sampling method [S]: tympanus.net/codrops/2022/11/08/3d-typing-effects-with-three-js | Low per frame; one 5-20 ms set-up | High: needs the web font, exact alignment and a resize path |
| 60k particles | Already in use. UntilLabs reports 60,000 at 60 fps, device not stated [S: tympanus.net/codrops/2025/12/10/simulating-life-in-the-browser-creating-a-living-particle-system-for-the-untillabs-website] | Known | Keep the 18k phone count |
| Width-axis title | Reuse `--swell`, which keeps the total near constant. Width changes can force layout each frame [S, blogs only, unmeasured; exact page not identified]; the h1 already has `contain: layout` | CPU, 12 spans | Breaks the transform/opacity preference. Use one short pulse, or per-letter `scaleX` |
| Pointer wake | Brighten snow near `L` | None | `L` is eased, so it trails; that suits a wake |

## 3. Three openings
Common to all: header, paragraph and button never hide or move. Depth reads 0 m at rest.
### A. Plunge — you fall through the surface
| Time | Water | Animal | Title | Gauge / controls |
|---|---|---|---|---|
| 0.00 | Pale sky, waterline low in frame, already rising: no hold | Absent | Full size, dark on pale, readable | Usable; marker at top, 0 m |
| 0.15-0.45 | Line reaches the title; bright meniscus, sloshing | Absent | Each letter narrows then swells as the line hits it, left to right, 20 ms apart, one 8% overshoot | Marker dips 6 px when the line passes, settles in 400 ms |
| 0.35-0.95 | Line accelerates and leaves the top; bubbles burst up behind it, bending the light | First dust rides inside the bubbles | Settled by 0.9 | Still |
| 0.80-1.60 | Bubbles thin out, small ones last; one caustic bloom, peak at 1.0 | Dust curls inward to the bell at its final position, no travel | Still | Still |
| 1.50-2.40 | Bloom decays to the resting web | Skin seals over the dust, arms unfurl last, first pulse at 2.0 | Still; pointer swell live | Still |
| 2.40 | `E` terms are 0 | Normal idle | Normal | Normal |

**Handover:** the resting hero already is the view from just under the surface, so the line leaving the top edge reveals the finished page. No cut or crossfade.
**Memorable because:** visitors enter the water instead of watching a logo. The title reacts to a cause they can see.
**Watch:** large vertical motion (hence the reduced-motion skip); start pale, not pure white. Without the waterline it is just a bubble wipe, so build that first.

### B. The word becomes the animal
| Time | Water | Animal | Title | Gauge / controls |
|---|---|---|---|---|
| 0.00 | Resting water | Absent | Solid | Resting |
| 0.10-0.50 | Light dims about 8% (anticipation) | Dust appears exactly on the letter shapes | Letters swell slightly, centre first | Resting |
| 0.40-1.40 | Rays brighten along the stream | Dust peels off in 12 threads and spirals up; centre letters lead, edges lag | Letters stay solid; each narrows a little as it sheds | Resting |
| 1.20-2.10 | Settles | Threads wind into bell, then lobes, then arms | Back to rest | Resting |
| 2.10-2.70 | Resting | Skin seals, first pulse | A last soft swell from that pulse | Resting |

**Handover:** the same dust points already belong to the animal; the title mix reaches 0 and the normal `grow` state remains.
**Memorable because:** it performs the page's premise in one shot: words turn into a creature. The lab repeats it at the end.
**Watch:** a late font misaligns the dust. If the font is not ready on the first frame, play the plain condensation instead.

### C. Decompression — the whole dive, backwards
| Time | Water | Animal | Title | Gauge / controls |
|---|---|---|---|---|
| 0.00 | Trench black-violet, sparse snow | Ember specks only | Squeezed to width 50, pale | Marker at bottom, 10,935 m |
| 0.10-0.50 | Slow start, snow begins to fall past | Specks gather into a glowing core | Still squeezed (tension) | Counting begins, slowly |
| 0.50-1.80 | Indigo, blue, teal rush past; snow streams down | Core rises with us, changing hue | Widens as pressure falls; ink turns pale to dark | Marker races up, eased with the water |
| 1.80-2.20 | Rays and surface web arrive, one bloom | Opens into the first animal | 8% too wide, then back | Hits 0 m, 4 px overshoot |
| 2.20-2.80 | Resting | Arms settle, first pulse | Resting | Resting |

**Handover:** it uses the page's own `dive(1 to 0)`, gauge maths and width axis, so the end state is the real one.
**Memorable because:** it shows the journey and the pressure idea before a word is read.
**Watch:** text contrast collapses while ink and water cross over in the middle. It spoils the trench, needs a dark first paint, and pushes the whole screen from dark to bright.

## 4. Ranking
1. **A. Plunge.** Clearest in the first half second, truest to where the hero sits, independent of the font, text readable throughout. Mostly one shader block.
2. **B. The word becomes the animal.** The most original idea and the best link to the lab, but the most code and the most ways to misalign. Choose it if the build has time to tune it.
3. **C. Decompression.** Least code, but the contrast dip and the spoiler are real costs.

Build order for A: section 0 fixes, waterline, title hit, condensation, bubbles, bloom. It should already feel finished after the first four. Do not merge A and B: two ideas in 2.4 s read as noise.

## 5. Small upgrades elsewhere (best effect per line first; all [J], line counts estimated)
1. **Arms stream as you dive (1 line, sea.js).** `depth - deep` is already a speed signal; add a clamped multiple of it to `Q.y`, so limbs trail upward on the way down.
2. **Snow is drawn into every birth (1-2 lines, VERT mode 3).** Pull `q` a little towards `P.xy` by `P.w`. Zone changes and the lab birth then feed on the water around them.
3. **Light ring on each change (2-3 lines, WATER).** An expanding soft ring from the animal, scaled by `P.w * (1. - day())`: subtle in the shallows, striking in the dark.
4. **Living wake (2 lines, mode 3).** Snow near the pointer brightens in the deep zones. Real dinoflagellates answer touch in about 15-22 ms [S: result set led by frontiersin.org/articles/10.3389/fmars.2023.1299602; exact paper not confirmed], so use no added delay, then a slow fade.
5. **Gauge marker answers zone changes (about 4 lines, CSS + class).** The coral tick stretches once by `scaleX`, 300 ms, origin right. Useful feedback, smallest effect.
