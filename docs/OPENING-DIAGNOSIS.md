# Opening diagnosis: first 5 seconds
Method: film strips on a fixed clock (60 fps steps; a 30 fps run for quality drops) at 1440x900 and 390x844, plus separate real-clock runs.
Everything ran on software GL, so real-clock times below are upper bounds, not what a visitor's GPU does. "0 ms" = first animation frame.
Fixes marked [T] were tried in `open-diag/trial/` and seen to work in `trial-*.png`. The live site was not edited.

## On every load (most likely what the client sees)
1. **Title jumps. HIGH.** When app.js runs. First paint is flat "Undiscovered", 1404 px of text in a 1354 px box, last letter cut by the
   screen edge. JS then splits it and swells the middle in one frame (letters 79 to 190 px wide). On a phone it goes 327 to 353 px.
   Cause: `app.js:162` `swell(.5)`; `style.css:82` `--em: 7.5` is measured for the swollen title, the flat one needs 7.8.
   Fix [T, desktop]: delete `swell(.5)`, set `--em: 7.8`. Any opening swell can then animate from the flat state.
2. **Animal starts in the wrong place. HIGH.** 0-1200 ms. It starts at screen centre, over the title and paragraph, and glides up.
   Cause: `sea.js:193` `pos = [0, 0, 1]`, eased at `sea.js:217`; `deep` at `:216` has the same flaw.
   Fix [T]: in `frame()` set `last = now` after `step()`, and in `step()` use `ease = r => still || !last ? 1 : ...`. First frame snaps.
3. **Red streak under the title. HIGH.** About 100-300 ms. A dense red comet shoots through the faint cloud.
   Cause: `sea.js:260` starts arms and reach at 0. The arm dust (32% of all points) is first invisible, then all packed into one short arm.
   Fix [T]: `from = to ? [...g] : next`.
4. **One frame of empty water, then the animal pops in. MEDIUM.** 0 ms; also with reduced motion. On software GL that frame lasted 0.75 s.
   Cause: `sea.js:250` and `hush()` (`app.js:164`) queue the sea's frame before the first `dive()`, which is what calls `grow()`.
   Fix [T]: `app.js:165` call `dive(performance.now())` directly instead of `wake()`.
5. **Cloud hangs, then snaps. MEDIUM.** 0-900 ms almost static, off-centre and hard to read on bright water; body forms in about 400 ms.
   Cause: `sea.js:261` `burst = 1`, held until k = .5 by `sea.js:214`. This is the part the new opening should replace, not patch.
6. **Flat teal swaps to lit water. LOW-MEDIUM.** First canvas frame. Cause: the CSS gradient (`style.css:24`) spans the whole page, so the
   first screen is one flat colour. Fix (not tried): fade `#sea` in over ~400 ms, or match the first screen of the gradient to the water.

## On slow networks or slow machines
7. **Font swap changes the title. HIGH on phones.** When fonts land (800 ms in the test). Phone fallback is 447 px in a 358 px box, so the
   title is cut to "Undiscover" and then shrinks. Desktop goes 1172 to 1316 px. The nav shifts too (CLS 0.029).
   Cause: `style.css:29` has no width-matched fallback (Arial Black is also absent on some systems); `index.html:10` `display=swap`.
   Fix (not tried): fallback `@font-face` like `Squeezed`, about 120% desktop and 73% phone for the flat title; or wait for the font.
8. **Sharpness drops in steps. MEDIUM, slow machines only.** At a steady 30 fps the canvas goes 1440, 1224, 1040, 884, 752 px wide by
   3.5 s, inside the opening. The look change is slight in the strips. Cause: `sea.js:244-245`; start-up hitches count too.
   Fix (not tried): ignore the first ~3 s, or do one early drop hidden under the cloud.

## Loading part-way down (reload, or a link such as #abyss)
9. **Bright surface flashes, then the sea dives. HIGH.** 0-500 ms. A reload at Midnight paints navy, flashes cyan surface with unreadable
   pale text, then darkens while the metres race from 182 to 2,675. Cause: `app.js:22` `pos = 0` and `sea.js:195` `deep = 0`.
   Fix [T]: fix 2, plus `pos = still || !last || ...` at `app.js:46`.
10. **#hash load scrolls through other zones. HIGH.** The first `grow()` is a zone passed on the way (Twilight for #abyss), so Thornstar
    starts orange, turns green, then cyan. Cause: `style.css:11` smooth scrolling also applies to the load jump.
    Fix [T]: before the first dive, `if (!scrollY) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: "instant" })`.
    Left over: the hero still shows until app.js runs.
11. **Header and metres vanish mid-fade. MEDIUM.** 0-300 ms: dark text fades to pale over a changing sea, with a dark shadow smudge on the
    metres. Cause: `style.css:51,59`. Fix [T]: allow those transitions only after a class added two frames in. (The trial left out the header
    backdrop's transition altogether; put it under the same class.)
12. **#lab: the name breaks mid-word. MEDIUM.** 300-500 ms "Stormc / rown". Cause: `style.css:131` animates `font-stretch: 150%`, which
    re-wraps. It also runs unseen, costing layout, on every normal load. Fix (not tried): animate only opacity and transform.

## First interaction
13. **Same animal explodes and re-forms. MEDIUM.** On first scroll from hero to Sunlight (`regrow.png`). Cause: `app.js:30` calls `grow()`
    although both use Rosewheel. Fix (in trial, not checked on screen): skip `grow()` when moving between sections 0 and 1.
14. **First pointer move re-flows the title. LOW.** 0.5 s ease; mid-way the letters overshoot the settled width by about 40 px. The lean is
    smooth. Cause: `style.css:83`, `app.js:70-80`. Fix: ignore pointer moves until the opening ends.
15. **Reduced motion: nav nudges** as "Pause motion" becomes "Play motion" (`app.js:62`). LOW. Fix: give the button a fixed min-width.

## Refuted
- Black canvas flash: none in the real-clock screencast; teal goes straight to water. Not tested on a real GPU.
- Clock start: `time` starts at 20 and the first step is capped at 50 ms, so no jump. Gauge at the top of the page: steady at 0 m.
- Layout shift score is a poor guide here: 0.029 at most, and it does not register the title jump at all.
