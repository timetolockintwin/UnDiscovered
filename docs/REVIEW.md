> Written before the lab changed from asking Claude to drawing. Paths such as `final/site` were working folders that are not kept here.

# Handoff for the final reviewer
Files: scratchpad `final/site`; the state before is in `final/before-review`. Strips are in `final/work/lz` (`b-` before, `a-` after).

**1. Checked and fine**
- `check.js`: 110 of 110 pass on the final files (also 110 before).
- Plunge and Twilight to Midnight (1440x900): every strip frame identical to before.
- Rise: same frames; only the phase of the heartbeat differs, caused by the `lab.set` fix alone (tested on its own).
- Shader text is the same, token for token, except comments and line breaks.
- Slider code, flicker numbers, lab.js and index.html are untouched.

**2. Fixed or cut**
- sea.js:381 Bug: grow an animal while paused, press Play, and it jumped back to the old one and changed again. Now it stays.
- sea.js:454 Bug: opening or reloading at the lab, the animal grew from a dot beside the "Grow it" button and slid across. Now it is in place.
- style.css:161 With that fixed, its arms crossed the caption for 0.3 s at load; the fade now starts in place.
- style.css:191-196 Phones: entering the lab closes over 0.4 s; it used to cut the arms off in one frame.
- sea.js The old morph's `burst` state is gone: the first frame always zeroed it. Only the rise sets it now (:413).
- sea.js:426,443 Guards for "no animal yet" cut; they could not be reached. One redundant first `wake()` cut.
- app.js:45 Sections are measured once per scroll frame, before any write (was 14 reads, some after writes). :244 same for `scrollY` in the rise.
- sea.js:349,418 Per-frame copies and views are made once; arm and lobe uniforms go only to the program that uses them.
- app.js:10,26 One `clamp`, `sum` and `tint` instead of repeats.
- Long lines split in sea.js, app.js and style.css, which is why there are more lines.

**3. Not checked, or worth a second look**
- Phones: during those 0.4 s the picture can briefly cover the lab heading on a very fast scroll.
- SPEC.md says the animal is gone before the new words arrive. At Twilight to Midnight it is still behind the title until about 0.8 s. Motion was off limits.
- sea.js reads `clientWidth` every frame. Kept: an observer would show one stretched frame on resize.
- No real phone, Safari, Firefox, real GPU or real Claude. Frame time was not measured, so the speed gains are by reading only.

# Before and after
| file | lines before | after | bytes before | after |
|---|---|---|---|---|
| index.html | 130 | 130 | 6,335 | 6,335 |
| style.css | 200 | 216 | 13,060 | 13,115 |
| app.js | 265 | 281 | 14,442 | 14,627 |
| lab.js | 95 | 95 | 6,361 | 6,361 |
| sea.js | 393 | 480 | 32,128 | 32,921 |
| total | 1,083 | 1,202 | 72,326 | 73,359 |

# Final review
- Verdict: ship. All code read once; no motion, visual or script changes made.
- Lint, same rules: eslint 0, html-validate 0, stylelint 7, all `font-family-name-quotes` on `Wide2`, `Narrow2`, `Squeezed2` (valid CSS, left alone).
- Changed: `claude:search` text (445 characters, now names the plunge and the scroll-driven changes); SPEC.md on side changes and on how a morph works.
- `check.js`: 110 of 110. The ArrowDown skip: 5 of 5 more runs passed, not under load.
- Saved data: animal, moved slider and draft written by the version before load identically in the new version, desktop and phone.
- Open, not changed because it is visual: phones show a 1-2 pixel bright line under the animal in the lab at some screen heights (390x844, 390x664; not 745). Already in the live version.
  Fix, tried on a copy, line gone at all three heights: style.css:195 `inset: 32svh 0 56svh` -> `inset: 32svh 0 calc(56svh - 1px)`.
- `RESEARCH.md` and `SPEC.md` sit in `final/site`; the page does not use them.
- Not tested: real phone, Safari, Firefox, real GPU, real Claude, frame rate.
