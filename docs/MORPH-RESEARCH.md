# Morph research: how one animal becomes the next (2026-12-22)
Labels: **[S]** read only as a search-result summary (publisher sites are blocked here; no page was opened). **[J]** my judgement, unsourced. **[M]** measured or run by me on a copy of the code.

## 1. Why today's morph reads harsh (all from `sea.js`)
1. **The body is destroyed.** `burst` peaks at .92 at 0.88 s [M]. Skin alpha is `1 - m`, so the skin is almost gone from about 0.4 to 1.2 s while 60,000 dust points jump from faint to .9 alpha. There is no animal left to follow.
2. **The dust is thrown far.** `flow` moves the skin by .47 of a body radius on average, tentacles by .96 and dust by about 1.3, up to 1.9 [M, unit-sphere estimate]. Every animal becomes the same spiky blob, so all the changes look alike.
3. **The onset is a jolt.** `burst` is a one-pole ease: it moves at full speed (about 2.8/s) on the first frame, with no anticipation. At half time its target flips from 1 to 0, so it reverses with a cusp.
4. **Everything moves on one clock.** All 13 genes share one smoothstep, all peak at 0.9 s and all stop together. Nothing leads, nothing trails.
5. **Thresholds turn a slow lerp into a snap.** `shut()` and `eel()` are smoothsteps over part of the lerp. Bell to eel closes in 0.30 s of the 1.8 s (10-90%). Eel to globe does it in 0.08 s, and first dips to .75, so the body half opens and shuts again [M].
6. **Counts sweep.** Arm angle is `TAU * id / n`, so while `n` lerps every arm slides round the rim towards one side. Lobes going 8 to 3 flash through 7, 6, 5 and 4.
7. **Interruption is worst.** A new `grow` restarts the clock and re-arms `burst`. Interrupted at 0.6 s, the animal stays dust until about 1.6 s [M, row 4 of the sheet]. Fast scrolling means permanent dust.
8. The halo is multiplied by `1 + P.w`, so the water nearly doubles in glow at the peak: a flash.

## 2. Principles, with numbers
| Principle | Use here | Source |
|---|---|---|
| Quick squeeze, slow release, then coast | contract : refill = 1 : 3. One model uses .63 s for *Aurelia* contraction. A pause of about .5 s ends each cycle in small *Aurelia* | [S] pages not pinned down; sets led by arxiv.org/pdf/1010.3357 and par.nsf.gov/servlets/purl/10293798 |
| Pulse rate of a small medusa | .78 Hz at 3-4 cm. The morph should last one or two beats, not fight them | [S] pmc.ncbi.nlm.nih.gov/articles/PMC4528605 |
| Release gives a second push | passive recapture adds 30% distance per cycle: let the body drift on after the squeeze | [S] pmc.ncbi.nlm.nih.gov/articles/PMC3816424 |
| Real bells fold | "crumpling": the margin rolls into the bell cavity and swimming stops for some seconds | [S] pdfs.semanticscholar.org/5294/5c9b3d5b13cd6065bb41d857f493fe6bda09.pdf; fold duration not found |
| Real change travels head to base | strobilation: constrictions form from the head down, deepen, and each piece becomes an ephyra | [S] ijdb.ehu.eus/article/pdf/11032183 |
| Rebirth goes through a ball | *Turritopsis* shrinks to a cyst, then a polyp; duration varies | [S] pmc.ncbi.nlm.nih.gov/articles/PMC6893190 |
| Arms rearrange, they do not pop | injured *Aurelia* ephyrae re-space the remaining arms to regain symmetry | [S] authors.library.caltech.edu/records/r7pmj-fbx84 |
| Colour is faster than form | squid chromatophores: 50 ms latency, 217-384 ms response. Cuttlefish papillae: under 1 s | [S] frontiersin.org/articles/10.3389/fphys.2021.675252 |
| Colour travels as bands | *Metasepia* "passing clouds" share one speed everywhere at a given moment; no absolute speed found | [S] mpg.de/8336540/colour-waves-cuttlefish and its result set |
| Ripples carry a body | Spanish dancer: body undulation plus flapping parapodia; no period found | [S] archive.aps.org/dfd/2016/l19/2 |
| Volume is kept | squash and stretch keep volume: radius x q means height x 1/q². Use half of that, full looks rubbery [J] | [S] evl.uic.edu/aej/527/papers/lasseter.pdf |
| Overlap; joints break in turn | one part leads, the others follow; crown to tip .5-.8 s [J] | same [S] |
| Anticipation | 80-150 ms, radius down 5-10% | [J] |
| About a second per change | about 1 s advised, 1.25 s and 2 s tested, staging for complex changes | [S] idl.cs.washington.edu/files/2007-AnimatedTransitions-InfoVis.pdf |
| Do not stagger at random | staggering had negligible or negative effect on tracking, as common motion is lost. Use one ordered wave | [S] visualcognition.psych.northwestern.edu/publications/ChevalierDragicevicFranconeri2014.pdf |
| Springs for anything interruptible | critically damped: `x = to + (d + (v + w d) t) e^(-w t)`. Carries velocity, never overshoots, frame-rate independent | [S] docs.rs/ftui-core/0.1.0/src/ftui_core/animation/spring.rs.html, theorangeduck.com/page/spring-roll-call |
| Trigger, do not scrub | a scrubbed morph can park half-way between animals beside the wrong text. GSAP force-finishes triggered ones above 2500 px/s; springs need no such rule | [S] gsap.com/docs/v3/Plugins/ScrollTrigger; the choice is [J] |

SDF or metaball merging (iquilezles.org/articles/smin) gives the softest blends but needs ray-marching, a different renderer. Only its idea, extra arms fusing into neighbours, is used below. No published site with a scroll-driven creature morph turned up; the nearest is the Medusae soft body (webgpu.com/medusae-a-soft-body-jellyfish-simulation) [S].

## 3. Three concepts
### A. "The change swims through it": a wave from crown to arm tip (prototyped)
The animal never dissolves. The crown becomes the new species first; the change runs down the bell, over the margin and out along the arms, with a gentle squeeze and a band of light riding it.
**Beats** (spring rates 4.6 and 14 [M]): 0-.15 s the squeeze gathers, colour starts · .35 crown half-way · .6-.75 margin half-way · 1.0 crown 95% · 1.05 tips half-way · 1.8 tips 95% · 2.2 at rest. No beat is a timer; they fall out of the springs.
**How**
1. CPU: replace `from/to/span` with six stations of 16 numbers: the 13 genes plus `shut`, `eel` and `petal`. Work out `shut` and `eel` from the target genome and spring them directly, which cures the snap and the dip in 1.5. Slot 11 (pulse, unused by the shader) carries `act`, how fast that station is changing.
2. Station 0 springs to the target at 4.6/s; each next station springs to the one before it at 14/s (about .14 s later each).
3. Shader: `uniform vec4 K[24]`; `G` becomes a plain global array filled by `gene(o)`, a quadratic B-spline over the stations (linear would crease the skin). Existing shape code keeps reading `G`. Order: skin `.45 * v`, arms `.45 + .55 * s`. `view()`, `unit()` and the water call `gene(0.)`, so the hanging point stays put. `ribbon()` calls it again after `body()`, which changes `G`. `FRAG` calls it from `S`.
4. Squeeze in `body()`: `q = 1. - .22 * G[11]; p.xz *= q; p.y *= 1. + .5 * (1. / (q*q) - 1.);`. Light: `c *= 1. + .5 * G[11] * G[2]`. Dust lifts slightly at the front only: `m = max(m, .16 * act * h.z)`. `burst` stays for the first birth only.
5. Lobes: `petal` (amplitude) springs to 0 at 12/s while the count is more than .6 from its target, then back. Petals flatten, recount and swell again.
6. Arms: `uniform vec3 R[24]` = angle in turns, presence, live-arm index for the dust. On `grow`, each new slot takes the nearest arm; spare arms glide onto the nearest slot and fade there. New arms bud from beside old ones.

**Hard pairs** [M, stills]: *bell to eel*: crown narrows, the skirt is drawn into a tube, bumps run down it; readable in every frame. *Eel to globe*: head swells, body shortens like a drawn-in sleeve, spines grow from the crown. *24 arms to 4*: they thin and gather into the tail.
**Interrupted**: retarget only. Values and speeds carry on; at 0.6 s the bell simply turned towards the new animal, no dust [M]. **Slider**: same springs x2.4, amplitude of squeeze and light follows speed, so small moves stay calm. **Lab**: waiting folds to the embryo by the same wave; Claude's answer retargets it, crown first. Let `seconds` scale both rates so 2.5 s waits feel slower.
**Cost**: identical geometry, more work per vertex. On a software renderer sharing a busy CPU, frames took about 3-4x as long mid-morph and 1.3-2x at rest with the shortcut [M, noisy]. That is a worst case for vertex work, not a GPU figure: **profile on a phone before shipping.** To cut it: use today's single-genome shader as a second program at rest, drop dust to a third mid-morph, and keep the morph out of the `slow` quality governor.

### B. "Bud and bloom": fold to a seed, then open
From crumpling and the *Turritopsis* cyst. The bell rolls its margin in, arms reel up, a glowing bud holds for a breath, then the next animal unfurls.
**Beats**: 0-.12 s bell flares 6% · .12-.55 margin rolls under, arms reel in from the tips · .55-.75 bud at 40% size, one soft heartbeat · .75-1.4 the new body opens crown first · 1.1-2.0 arms unroll · 2.2 at rest.
**How**: A's stations, plus one waypoint genome (`bell .5, lobes 0, arms kept, reach .05, spikes 0, stretch .4, ruffle 0`, blended hue). Retarget from bud to species when station 5 is within 10% of the bud. Swap lobe and arm counts inside the bud, so no arm matching is needed. For the roll, add `fold` in `body()`: past `v > 1. - .5 * fold`, reflect `v` back and take 8% off `r`, which tucks the margin up inside. Arm reel: `len *= 1. - fold`.
**Hard pairs**: all of them become easy, because every pair goes through the same bud; that is also its weakness: five changes, one gesture. The eel shrinks a long way.
**Interrupted**: while folding, change only the destination; while blooming, bloom straight into the new one if over 50% open, else fold back. Fast scrolling shows a bud that stays shut until the visitor stops, which is honest and calm. **Slider**: bypass the bud entirely. **Lab**: the best fit of the three; the embryo already is the bud, so waiting is a held beat and the answer is the bloom.
**Cost**: about A's (estimate); fewer pixels in the middle.

### C. "Moult": the new animal slides out of the old one
The old skin turns inside out: its margin rolls up over the crown as a thin glass sleeve while the new body descends through the bell opening, with a luminous ring where they meet.
**Beats**: 0-.2 s bell lifts and widens 8% · .2-1.2 the ring climbs from margin to crown, the new body emerges below it · .8-1.6 new arms drop with a trailing delay · 1.2-1.7 the old sleeve thins to a halo and lets go · 2.0 at rest.
**How**: two genome uniforms, `A` and `B`, plus the ring height `f` going 1 to 0. Draw the skin twice (300 more instances). Old skin: for `v > f` use `v' = 2f - v` with `r *= 1. + .12 * (v - f)`, alpha x `(1 - (v - f))`. New body: scale `.6` to 1, offset up by `(old height) * f`, alpha hidden above the ring. Light: `exp(-pow((v - f) * 14., 2.))`. Arms and dust: two sets that cross-fade.
**Hard pairs**: *bell to eel* is superb, an eel leaving a bell. *Eel to globe* is poor: a globe is wider than the eel it must leave, so it has to swell after exit. *Many arms to few*: two sets overlap and tangle.
**Interrupted**: weak. Three animals would be needed, so it must finish at 4x speed (about .3 s) or fall back to A. **Slider**: cannot be used; needs A's springs. **Lab**: good for the answer, wrong for waiting.
**Cost**: about 2x skin vertices and overlapping fill for 1.5 s (estimate); worst on phones.

## 4. Ranking
1. **A, for every zone change and slider.** It answers "harsh" directly: the animal stays whole, each pair changes differently, and interruption costs nothing. It is the only one tested.
2. **B, for the lab only, as a layer on A.** Waiting for Claude folds into the bud; the answer blooms. Little code once A exists.
3. **C, not now.** One stunning pair, weak interruption, double drawing, and it still needs A underneath.

**Left to do on A**
- `still(true)` / reduced motion must snap all stations and arms to the target; the prototype skips this and would not settle.
- `seconds` is only tested as under or over .5; sliders, embryo and the opening were not run with the prototype.
- Pink to green passes through yellow, because hue takes the short way round. If that reads as a third animal, blend the two RGB colours at the front instead.
- Judged from stills at 50 ms steps in software rendering. Watch it live before choosing spring rates; try 5.5 and 16 for a quicker change (tips 95% at 1.5 s [M]).
- Arms get different random lengths after a deal, since length belongs to the arm, not the slot. Harmless, but frames will not match today's exactly.
