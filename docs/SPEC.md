# Undiscovered — spec and contracts
One page. Scrolling is a dive from the surface (0 m) to the hadal trench (10,935 m). One giant living creature, drawn in
raw WebGL2, hangs in the water the whole way and becomes a different animal in each zone. At the bottom the visitor
draws an animal nobody has seen: one line for the body, one for each arm; the same shader grows it live.
Honesty: creatures are imagined, say so. Ocean facts only if well established. No invented quotes, stats, users or credentials.

Vanilla HTML/CSS/ES modules. No libraries, build, bundling or minifying. Smallest code that does the job.
Files: index.html, style.css, app.js (scroll, page), sea.js (WebGL), lab.js (genomes). Google Fonts only external.

## Look
Water colour is the page background, continuous with scroll: bright cyan-teal sunlit -> saturated blue -> indigo -> near-black
warm-violet trench. One fixed palette for light and dark viewers. Text plainly readable at every depth (dark ink at surface,
pale below; scrims never look like cards). Accent: the living creature's own hue + one hot coral for actions.
Type: display "Anybody" (variable width+weight; animate the width axis with depth/pressure: wide at the surface, squeezed in
the trench - pressure made typographic), body "Instrument Sans". Hero name may be huge. Body 16-17px, nothing under 13px.
No tracked caps, monospace eyebrows, 01/02/03 numbering, bordered cards, purple gradient, emoji, slogans.
Must work at 360px, 700px, 1440px; no sideways scroll. All text present at load, never hidden awaiting scroll.

## Genome (all shapes in one shader; a morph moves these numbers, each setting off in its turn)
{ name, latin, note, depth(m 0..10935),
  hueA 0..1, hueB 0..1, glow 0..1,
  bell 0..1 (flat disc..tall dome), lobes 0..16 int (radial symmetry), ruffle 0..1 (edge frill),
  arms 0..24 int, reach 0..1 (arm length), curl 0..1, spikes 0..1, twist -1..1, pulse 0.1..1 (rate), stretch 0..1 (round..eel-like) }

## sea.js
export function mount(canvas) -> { path(stops), sink(d), grow(genome, seconds=1.8), play(kind, seconds, tick), hurry(), look(x,y), dive(t), still(bool) } or null if no WebGL2
 - path: [[genome, x, y, scale], ...] top to bottom: each animal and where its top hangs. sink: position along it (0 first, 1 second);
   the body is a pure function of it, followed by critically damped springs, so it reverses and never restarts. It changes sides
   between the old words and the new, dimmer and a little smaller while it crosses. On a quick scroll it can still be behind
   the new title for a moment
 - grow: the last animal becomes another in its own time (under .5 s: follows a slider)
 - play: an opening (1 plunge on a first visit, 2 rise on Back to the surface); tick(t, over) in app.js returns the scene for every
   frame. hurry: ends it within .15 s
 - look: pointer in -1..1; creature leans/drifts softly. dive: 0..1 page depth: water colour, god rays/caustics near the surface,
   marine snow, darkness. still(true): reduced motion, draws a single
   settled frame on demand only (no loop).
 - Creature is luminous dense points and/or filaments generated from gl_VertexID (no vertex buffers), premultiplied blending so it
   reads on bright water AND in the dark. Water is a fullscreen triangle. DPR cap, pause when hidden, context loss + restore, resize.
## lab.js
export const zones = [{from, to, genome}] x5 (sunlight 0-200, twilight 200-1000, midnight 1000-4000, abyss 4000-6000, hadal 6000-10935); names and facts live in the HTML
export const presets = [{label, genome}]
export function clean(raw) -> safe genome (clamps, defaults, string caps)
export function body(line, seconds), limbs(lines, height) -> genes from a drawing; hatch() -> a new animal to put them in. No AI, no network.
genome.shape (or null): 24 radii + half height. sea.js spins it into the body (uniform Z), blended in like every other number.
