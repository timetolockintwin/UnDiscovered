import { mount } from "./sea.js";
import { zones, presets, clean, hatch, body, limbs, reach } from "./lab.js";

const $ = s => document.querySelector(s), make = (tag, props) => Object.assign(document.createElement(tag), props);
const root = document.documentElement, pad = $("#pad");
let sea; // without WebGL2 the CSS water stays
try { sea = mount($("#sea")) } catch (e) { console.error(e) }
$("#sea").hidden = !sea;
const format = new Intl.NumberFormat("en").format;
const clamp = t => Math.min(1, Math.max(0, t)), sum = list => list.reduce((a, b) => a + b, 0);
const wide = matchMedia("(width >= 800px)"), calm = matchMedia("(prefers-reduced-motion: reduce)");

// Each letter gets its own span; screen readers still hear the whole word.
const letters = (el, text) => {
  el.ariaLabel = text;
  el.replaceChildren(...[...text].map((c, i) =>
    make("span", { ariaHidden: true, textContent: c === " " ? "\u00a0" : c, style: `--i: ${i}` })));
  return [...el.children];
};

/* The dive */
const stops = [...document.querySelectorAll("main > section")], LAB = stops.length - 1;
const links = [...document.querySelectorAll("nav a")];
let at = -1, pos = 0, last = 0, still, frame, playing;

const tint = dark => $("[name=theme-color]").content = dark ? "#0b2f6f" : "#2fc4cf"; // the browser's own bars
const arrive = i => {
  at = i;
  root.classList.toggle("deep", i > 1);
  root.classList.toggle("at-lab", i === LAB);
  tint(i > 1);
  links.forEach((a, n) => a.ariaCurrent = n === i - 1 ? "true" : null);
};
// Which animal hangs at each stop, where its top is, and how big it is. Hero and Sunlight share one.
const place = () => sea?.path(stops.map((_, i) => {
  const genome = i === LAB ? creature : zones[Math.max(0, i - 1)].genome;
  if (!wide.matches) return [genome, 0, i ? .8 : .76, Math.min(1.5, .7 * innerHeight / innerWidth) * (i ? 1 : 1.4)];
  if (!i) return [genome, 0, .8, 1.1];
  if (i === LAB) return [genome, -.55, .8, .7];
  return [genome, i === 1 ? .52 : i % 2 ? .48 : -.63, .76, .85];
}));

// Position is counted in sections, so every zone gets the same length of gauge whatever its metres.
const dive = now => {
  const boxes = stops.map(s => s.getBoundingClientRect()); // measured once, before anything is written
  const mid = innerHeight / 2, i = Math.max(0, boxes.findLastIndex(b => b.top <= mid));
  const goal = Math.min(LAB, i + (mid - boxes[i].top) / boxes[i].height);
  if (i !== at) arrive(i);
  // The animal changes while the border between two zones crosses the screen, and is whole while a zone is pinned.
  sea?.sink(sum(boxes.slice(1).map(b => clamp((innerHeight - b.top) / innerHeight / .9))));
  pos = still || !last || Math.abs(goal - pos) < .001 ? goal : pos + (goal - pos) * (1 - Math.exp(-Math.min(now - last, 100) / 130));
  last = now;
  if (!playing) read(pos);
  frame = pos === goal ? 0 : requestAnimationFrame(dive);
};
const read = pos => { // everything that shows how deep we are
  const zone = zones[Math.floor(pos) - 1], down = clamp((pos - 1) / zones.length);
  const metres = format(Math.round(zone ? zone.from + (zone.to - zone.from) * (pos % 1) : down * zones.at(-1).to));
  document.querySelectorAll(".gauge p").forEach(p => {
    p.firstChild.textContent = metres;
    p.style.transform = `translateY(${down * 100}cqh)`;
  });
  // Shallows stay bright behind dark text, then the water darkens quickly where the text turns pale.
  sea?.dive((Math.max(0, pos - .5) / (LAB - .5)) ** 1.4 + .06 * Math.sin(Math.PI * Math.min(3, Math.max(1, pos))));
};
const wake = () => frame ||= requestAnimationFrame(dive);
addEventListener("scroll", wake, { passive: true });
addEventListener("resize", () => { place(); wake(); });

const hush = on => {
  still = on;
  root.classList.toggle("still", on);
  $("#motion").textContent = on ? "Play motion" : "Pause motion";
  sea?.still(on);
};
$("#motion").onclick = () => hush(!still);
calm.onchange = () => hush(calm.matches);

/* The title swells where the pointer is, and the other letters make room. */
const title = letters($("h1"), $("h1").textContent);
const swell = x => {
  const w = title.map((_, i) => .6 + 1.2 * Math.exp(-(((i + .5) / title.length - x) ** 2) / .025));
  const mean = sum(w) / w.length;
  title.forEach((s, i) => s.style.setProperty("--swell", w[i] / mean));
};
addEventListener("pointermove", e => {
  if (still || playing || e.pointerType === "mouse" && !e.movementX && !e.movementY) return; // browsers send a still "move" on load
  const x = e.clientX / innerWidth;
  sea?.look(x * 2 - 1, 1 - e.clientY / innerHeight * 2);
  if (!at) swell(x);
});

/* The lab */
let saved;
try { saved = JSON.parse(localStorage.undiscovered) } catch { /* nothing saved, or storage is blocked */ }
const save = () => { try { localStorage.undiscovered = JSON.stringify({ creature }) } catch { /* storage is blocked */ } };
let creature = clean(saved?.creature ?? presets[0].genome);

const say = text => $("#status").textContent = text;
const degree = (n, low, mid, high) => n < .34 ? low : n < .67 ? mid : high;

const describe = () => {
  const g = creature;
  $("#traits").textContent = [
    g.arms ? `${g.arms} ${degree(g.reach, "short", "long", "very long")}, ${degree(g.curl, "straight", "curved", "coiled")} arms` : "No arms",
    g.lobes ? `${g.lobes} ${degree(g.ruffle, "smooth", "wavy", "frilled")} lobes` : "a smooth body",
    `${degree(g.spikes, "soft", "prickly", "bristling")} skin`,
    `a ${degree(g.pulse, "slow", "steady", "racing")} pulse`,
  ].join(", ") + `. Lives near ${format(g.depth)}\u00a0metres.`;
  sliders.forEach(s => { s.input.value = s.out.textContent = s.max ? g[s.gene] : Math.round(g[s.gene] * 100) });
};
const show = (genome, seconds) => {
  creature = genome;
  letters($("#name"), genome.name);
  $("#name").style.setProperty("--em", Math.max(5, genome.name.length) * .58);
  $("#latin").textContent = genome.latin;
  $("#note").textContent = genome.note;
  describe();
  sea?.grow(genome, seconds);
};
const sliders = [["hueA", "Colour"], ["bell", "Dome"], ["lobes", "Lobes", 16], ["arms", "Arms", 24], ["reach", "Arm length"], ["spikes", "Spikes"]]
  .map(([gene, text, max]) => {
    const label = make("label"), out = make("span"), input = make("input", { ariaLabel: text, type: "range", max: max ?? 100 });
    input.oninput = () => { creature = { ...creature, [gene]: input.value / (max ? 1 : 100) }; describe(); sea?.grow(creature, .3); save() };
    // Safari on iPhone only slides from the thumb itself; anywhere else on the track it would ignore the finger. So a finger is followed by hand.
    const slide = e => {
      if (e.touches.length > 1) return;
      e.preventDefault();
      const { left, width } = input.getBoundingClientRect(), thumb = 28;
      input.value = input.max * (e.touches[0].clientX - left - thumb / 2) / (width - thumb);
      input.oninput();
    };
    for (const type of ["touchstart", "touchmove"]) input.addEventListener(type, slide, { passive: false });
    label.append(text, out, input);
    $("#genes").append(label);
    return { gene, max, input, out };
  });

for (const { label, genome } of presets) {
  const onclick = () => {
    wipe();
    show(genome);
    save();
    say(`${genome.name} has grown.`);
    if (at === LAB && !wide.matches) $("figure").scrollIntoView();
  };
  $("#presets").append(make("button", { type: "button", textContent: label, onclick }), " ");
}

/* The drawing pad. The first line is the body, every later one an arm, and the animal follows the pen. */
let lines = [], pen; // pen: the line being drawn
const wipe = () => { lines = []; pen = null; pad.replaceChildren(); $("#clear").hidden = true };
const spot = e => {
  const { x, y } = new DOMPoint(e.clientX, e.clientY).matrixTransform(pad.getScreenCTM().inverse());
  return [Math.min(320, Math.max(0, x)), Math.min(240, Math.max(0, y))];
};
const height = line => Math.max(20, Math.max(...line.map(p => p[1])) - Math.min(...line.map(p => p[1])));
const drawn = () => lines.length
  ? { ...creature, ...limbs([...lines.slice(1), pen.line], height(lines[0])) }
  : { ...pen.animal, ...body(pen.line, (performance.now() - pen.start) / 1000) };
const lift = keep => {
  if (!pen) return;
  const { line, path } = pen, first = !lines.length;
  if (keep && reach(line) > 12) {
    if (first) show(drawn(), .3);
    else { creature = drawn(); describe(); sea?.grow(creature, .3) }
    lines.push(line);
    save();
    $("#clear").hidden = false;
    say(first ? `${creature.name} is alive. Now give it arms, one line each.` : `${creature.name} has ${creature.arms} ${creature.arms > 1 ? "arms" : "arm"}.`);
  } else { // a dot, or the system took the finger away
    path.remove();
    sea?.grow(creature, .3);
  }
  pen = null;
};
pad.onpointerdown = e => {
  if (pen || e.button) return;
  pad.setPointerCapture(e.pointerId);
  if (!lines.length) pad.replaceChildren(); // the hint
  const path = document.createElementNS(pad.namespaceURI, "path");
  pad.append(path);
  pen = { id: e.pointerId, line: [spot(e)], path, start: performance.now(), animal: lines.length || hatch() };
};
pad.onpointermove = e => {
  if (e.pointerId !== pen?.id) return;
  pen.line.push(spot(e));
  pen.path.setAttribute("d", `M${pen.line.join("L")}${lines.length ? "" : "Z"}`);
  if (reach(pen.line) > 12) sea?.grow(drawn(), .3);
};
pad.onpointerup = e => { if (e.pointerId === pen?.id) lift(true) };
pad.onpointercancel = e => { if (e.pointerId === pen?.id) lift(false) };
pad.addEventListener("touchstart", e => e.preventDefault(), { passive: false }); // drawing never scrolls the page
$("#clear").onclick = () => { wipe(); say("Draw another one.") };

/* The openings. A score moves the page for second t, and returns the scene for sea.js and a transform for each letter of the title. */
const smooth = t => (t = clamp(t)) ** 3 * (t * (6 * t - 15) + 10);
const play = (kind, seconds, score) => {
  const start = performance.now();
  playing = true;
  sea.play(kind, seconds, (t, over) => {
    if (performance.now() - start > 4500) sea.hurry(); // a machine too slow for the show does not have to sit through it
    const scene = score(t, over);
    document.querySelectorAll(".hero h1 span").forEach((s, i) => s.style.transform = over ? "" : scene.letter(i % title.length)); // the rise has two titles
    if (over) {
      playing = false;
      root.classList.remove("opening");
      wake();
    }
    return scene;
  });
};
// Any input hurries an opening to its end, except a held Enter or our own jump to the top.
const hurry = e => { if (!e.repeat && (e.type !== "scroll" || scrollY)) sea?.hurry() };
for (const cue of ["wheel", "touchstart", "pointerdown", "keydown", "scroll", "pagehide"]) addEventListener(cue, hurry, { passive: true });

// First visit: the view sinks through the surface, and each letter bobs as the water reaches it. index.html decides if it plays.
const plunge = () => {
  const base = 1 - $("h1").getBoundingClientRect().bottom / innerHeight, hits = [];
  play(1, 2.8, t => {
    // the waterline dips, then sweeps up past the top
    const k = clamp((t - .2) / 1.3), line = -.1 - .06 * Math.sin(Math.min(t / .5, 1) * Math.PI) + 1.46 * k * k * (3 - 2 * k);
    // a last soft wobble of the view, the bell and the arms, all still by the end
    const settle = Math.max(0, t - 1.3), bob = .06 * Math.sin(settle * 4.2) * (1 - settle / 1.5);
    const x = clamp((t - 1.6) / 1.2), swing = (1 - x) ** 2;
    $("#sea").style.opacity = clamp(t / .3); // over the painted sky
    return {
      E: [t, line, base + .06, 1.36 - line - bob], empty: t < .8,
      size: 1 + .12 * swing * Math.sin(x * 9), trail: .8 * swing * Math.cos(x * 5),
      letter: i => {
        if (line + .05 - .1 * i / title.length > base) hits[i] ??= t;
        const age = t - (hits[i] ?? t), wave = Math.exp(-age * 5) * Math.sin(age * 12);
        return `translateY(${-24 * wave}%) rotate(${(i % 2 ? 5 : -5) * wave}deg)`;
      },
    };
  });
};

// Back to the surface: the animal lets go, its sparks climb the whole dive, and daylight sweeps down over them.
const rise = () => {
  const LEAP = .3, OPEN = 1.5, widths = title.map(s => s.offsetWidth);
  const ring = t => t > 0 ? Math.exp(-5 * t) * Math.sin(9 * t) * (1 - smooth(t / .8)) : 0; // one overshoot, then rest
  // The page keeps its dark ink. A pale copy lies over it, in a window that slides down and away with the edge of the light.
  const ink = make("div", { className: "ink deep", inert: true }), sheet = make("div");
  ink.append(sheet);
  play(2, 2.4, (t, over) => {
    if (t >= LEAP && !ink.isConnected) {
      location.assign("#top"); // as the link would, so history and focus go where it takes them
      scrollTo({ top: 0, behavior: "instant" });
      last = 0; // the depth lands at once too
      dive(performance.now());
      sheet.append(...["header", ".gauge", ".hero"].map(s => $(s).cloneNode(true)));
      document.body.append(ink);
    }
    const u = clamp((t - .2) / 1.3), speed = 16 * (u * (1 - u)) ** 2;
    const depth = (LAB - 2) * (1 - smooth((t - .15) / 1.1)) + 2 * (1 - smooth((t - .8) / 1.35)); // quick through the dark, slower into the light
    const fade = t < LEAP ? 1 - smooth(t / LEAP) : smooth((t - LEAP) / .3);
    const edge = clamp(2 - depth) * 100, dark = ink.isConnected && !edge, top = scrollY; // asked before the writes below
    read(depth);
    document.querySelectorAll("main, footer, .ink .hero").forEach(part => part.style.opacity = fade);
    root.classList.toggle("dark", dark);
    if (ink.isConnected) {
      tint(dark);
      $(".ink .hero").style.transform = `translateY(${-top}px)`; // scrolls with the page under it
    }
    ink.style.transform = `translateY(${edge}%)`;
    sheet.style.transform = `translateY(${-edge}%)`;
    if (over) ink.remove();
    // Pressure squeezes the word towards its middle, which is freed first; then a bump runs along it. It never grows past its own length.
    const bumps = widths.map((w, i) => w * .16 * ring(t - OPEN - i * .03)), excess = sum(bumps) / sum(widths);
    const extra = widths.map((w, i) => bumps[i] - w * (excess + .3 * (1 - smooth((t - .4 - Math.abs(i - 5.5) * .04) / 1.3))));
    const shift = i => sum(extra.slice(0, i + 1)) - (extra[i] + sum(extra)) / 2; // each letter makes room for those before it
    const spark = smooth(t / .4) * (1 - smooth((t - .3) / 2.1));
    return {
      E: [speed, speed - .7 * ring(t - OPEN), depth, spark],
      burst: smooth(t / .35) * (1 - smooth((t - .55) / .8)),
      letter: i => `translate(${shift(i)}px, ${-6 * speed}%) scale(${1 + extra[i] / widths[i]}, ${1 + .12 * speed})`,
    };
  });
};
$("footer a").onclick = e => {
  if (!sea || still || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  if (!playing) rise();
};

place();
show(creature);
hush(calm.matches);
dive(performance.now());
if (sea && !still && !scrollY && root.classList.contains("opening")) {
  try { sessionStorage.opened = 1 } catch { /* storage is blocked */ }
  plunge();
} else root.classList.remove("opening");
requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add("ready")));
