# Why the change of shape looks harsh

Tool: `morph-diag/morph.js` (usage in its first lines), about 5 s for a strip, 30–60 s with `METRIC=1`. `all.sh <site> <outDir>` runs all pairs.
Strips and numbers of the current build: `morph-diag/before/`. Line numbers are those of `openings/plunge/`; the same lines are 7–17 further down in `v2/site/sea.js`. Rendered in software at 1440×900, 60 fps; t = 0 is the section crossing or click.

## In one line
Every change is an explosion: the animal starts sideways at full speed, is shredded into the same jagged four-pointed cloud whatever it was, has no body for 0.7 s, then snaps back as something else. Nothing carries over from old to new.

## Causes, worst first
1. **The body goes away.** `burst` runs to 1 (sea.js:289) and `melt` turns it straight into opacity (:80, :94, :104). Skin opacity falls to 9 % at 883 ms and stays under 40 % from 333 ms for 670 ms, in every pair. Genes interpolate well underneath, but at the halfway point nobody can see it.
2. **The same torn cloud every time.** `flow` (:37) displaces all points by up to about a body width and folds them into sharp points. Silhouette grows to 1.5–2.3× the larger animal and covers the headline; grain (speckle) is 1.5–2.5×. The skin mesh is bent by it too (:95), so the bell looks crumpled before it fades (250–450 ms) and after it returns (1000 ms).
3. **It starts with a jolt.** Position eases exponentially (:292), so it is fastest in its first frame: 0 to 33–38 px/frame at 17 ms. In zone pairs this is the worst jump (1.3–2.5× the mean change) and often the peak. It also whips `lag` (:296, :308). hero–sunlight, which has no morph, shows the same jolt.
4. **Dust teleports.** Each grain picks its arm with `int(g.x * ceil(G[6]) * 3.)` (:108), so all arm dust is reshuffled whenever the arm count passes a whole number. Dust p95 is 211–409 px/frame. Checked: with a fixed 72 slots it drops from 257 to 24.
5. **The return is a snap.** The target of `burst` flips at k = 0.5 (:289) and the skin comes back in noisy patches (FRAG :155): 9 % to 56 % opacity in 200 ms, with light changing up to 8 % in one frame (950–1000 ms).
6. **Interruptions start over.** `grow` restarts the clock from zero speed and holds `burst` at 1 (:340–342). Turn back halfway: no body for 1.4 s. Scroll all zones in 2 s: no body for 2.1 s, only cloud.

## Pair by pair (peak = % of the animal's light that changes in one frame; idle is 3–11)
| Pair | Peak | Jump | Skin px/f | Dust px/f | Silhouette | Grain | What you see |
|---|---|---|---|---|---|---|---|
| hero–sunlight | 47 | 1.7 | 15 | 15 | 0.9 | 1.0 | Only the jolt (cause 3); the rest is good |
| sunlight–twilight | 92 | 1.3 | 38 | 259 | 1.8 | 2.5 | Bell crumples, cloud fills the left half, lantern pops in at 1 s |
| twilight–midnight | 95 | 1.8 | 68 | 271 | 1.5 | 2.3 | Lantern shreds behind the headline; the eel appears from nowhere |
| midnight–abyss | 91 | 2.1 | 37 | 281 | 2.3 | 2.3 | Biggest cloud; the eel's tail stays solid while its head is gone (350 ms) |
| abyss–hadal | 81 | 1.7 | 35 | 338 | 1.8 | 2.2 | Two similar domes, yet the dome is destroyed between them |
| hadal–lab | 81 | 1.3 | 33 | 273 | 2.0 | 1.6 | Same: dome to dome through a cloud, over the form |
| lab preset | 72 | 1.0 | 22 | 211 | 2.0 | 1.5 | No travel, so the cloud alone reads as an explosion; light 1.4× |
| lab Claude | 80 | 0.7 | 121 | 409 | 1.9 | 1.6 | Explodes twice; the calm embryo shows for about 0.5 s; light jumps 12 % |
| interrupt | 100 | 1.0 | 38 | 262 | 2.5 | 4.3 | A cloud hangs over the text for 1.4 s |
| fast | 93 | 0.7 | 32 | 263 | 1.7 | 1.8 | None of the four animals in between ever forms |
Reversed pairs match: peak 80–94, jump 1.5–2.5, silhouette 1.6–2.1, same 9 % skin. Worst is twilight–sunlight (jump 2.5). On a phone (390×844, one pair) peak is 123.

## Targets (built into `METRIC=1` as PASS / FAIL)
- Peak frame change ≤ 80 %, peak / mean ≤ 2.2, worst jump between frames ≤ 0.3 of the mean
- Skin speed p95 ≤ 24 px/frame, dust ≤ 40 · skin opacity ≥ 0.7 of rest throughout: there is always a body
- Silhouette 0.85–1.25× and light 0.75–1.2× the two ends, light change ≤ 5 % per frame, grain ≤ 1.3×

Reachable: a test copy (`morph-diag/calib/`) with no burst and an ease-in-out move got jump 0.06–0.15, skin 20–24 px/frame, silhouette ≤ 1.19, opacity 1.0 on three pairs. It failed only on dust, which cause 4 explains. It is a yardstick, not a proposal.
Limits: the numbers see speed and continuity, not beauty, so look at the strip as well. Skin opacity needs the shader output `S` (alpha in w); rename it and that line disappears.

## Seen on the way
The lab name wraps to a second line and back while its letters widen, so the text below jumps ("Confet/ti", 350 ms after a click): `font-stretch: 150%` in style.css:136.
