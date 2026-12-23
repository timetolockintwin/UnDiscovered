// Genomes: the five animals of the dive, five presets, and the geometry that turns a drawing into a new one.
const genes = { // name: [min, max, default, whole number?]
  depth: [0, 10935, 10935, 1], hueA: [0, 1, .05], hueB: [0, 1, .85], glow: [0, 1, .7],
  bell: [0, 1, .6], lobes: [0, 16, 8, 1], ruffle: [0, 1, .4], arms: [0, 24, 10, 1], reach: [0, 1, .6],
  curl: [0, 1, .4], spikes: [0, 1, .1], twist: [-1, 1, .2], pulse: [.1, 1, .4], stretch: [0, 1, .3],
};
const texts = { name: [18, "Unnamed"], latin: [48, "Species incognita"], note: [220, ""] };

const num = (v, [min, max, fallback, whole]) => {
  if (!Number.isFinite(v)) return fallback;
  const n = Math.min(max, Math.max(min, v));
  return whole ? Math.round(n) : n;
};
const str = (v, [cap, fallback]) => {
  if (typeof v !== "string") return fallback;
  const chars = [...v.replace(/[\s\p{Cc}]+/gu, " ").trim()];
  return (chars.length > cap ? chars.slice(0, cap - 1).join("").trimEnd() + "…" : chars.join("")) || fallback;
};

export function clean(raw) {
  const out = {};
  for (const k in texts) out[k] = str(raw?.[k], texts[k]);
  for (const k in genes) out[k] = num(raw?.[k], genes[k]);
  const shape = raw?.shape; // of a drawn animal: 24 radii from top to bottom, then half its height
  out.shape = Array.isArray(shape) && shape.length === 25 && shape.every(Number.isFinite) ? shape.map(n => Math.min(2, Math.max(0, n))) : null;
  return out;
}

// Numbers come in the order of `genes`.
const numbers = (...n) => Object.fromEntries(Object.keys(genes).map((k, i) => [k, n[i]]));
const make = (name, latin, note, ...n) => ({ name, latin, note, ...numbers(...n) });

//                    depth  hueA hueB glow bell lobes ruf arms reach curl spike twist pulse stretch
export const zones = [
  { from: 0, to: 200, genome: numbers(40, .92, .05, 1, .5, 8, .8, 16, .4, .3, 0, .15, .6, .05) }, // Rosewheel
  { from: 200, to: 1000, genome: numbers(640, .12, .03, .7, 1, 5, .2, 24, 1, .12, 0, .1, .35, .35) }, // Lantern widow
  { from: 1000, to: 4000, genome: numbers(2600, .28, .45, .85, .55, 3, .6, 4, .5, .6, .1, .9, .5, 1) }, // Ribbon wyrm
  { from: 4000, to: 6000, genome: numbers(5100, .52, .92, .8, .5, 6, .05, 6, .75, .2, 1, 0, .15, .1) }, // Thornstar
  { from: 6000, to: 10935, genome: numbers(10900, .01, .1, 1, .8, 12, .5, 12, .85, 1, .25, -.8, .2, .1) }, // Ember coil
];

export const presets = [
  { label: "A thunderstorm at night", genome: make("Stormcrown", "Tonitricorona violacea", "A violet cloud of a dome with yellow flashing down its seams, sharp spines above and long arms falling like rain.",
    3200, .72, .15, 1, .8, 7, .15, 22, 1, .35, .5, .3, .8, 0) },
  { label: "My grandmother’s kitchen", genome: make("Dumpling moon", "Culinaluna rotunda", "A warm, rounded bell with a crimped edge like dough, and small curled arms for stirring.",
    300, .14, .97, .6, .65, 14, .7, 8, .25, .75, 0, .4, .3, 0) },
  { label: "A slow cello", genome: make("Low bow", "Gravichorda lenta", "A long violet body around a rosy core, with four strings and one very slow pulse.",
    4500, .75, .09, .6, .9, 2, .1, 4, 1, .55, 0, -.35, .1, .8) },
  { label: "First snow", genome: make("Hushflake", "Nivitacita sexloba", "Six flat, icy-blue lobes with fine points, like a flake that never lands.",
    900, .5, .62, .75, .05, 6, .35, 12, .45, 0, .35, 0, .15, 0) },
  { label: "Carnival at 2 a.m.", genome: make("Confetti eel", "Festanguis saltans", "A pink body strung with lights, trailing green arms like streamers and pulsing fast.",
    1500, .9, .35, .95, .45, 10, 1, 18, .6, .9, .15, -1, 1, .65) },
];

/* From a drawing. A line is a list of [x, y], y downwards. */
const clamp = (x, low = 0, high = 1) => Math.min(high, Math.max(low, x));
const gap = ([ax, ay], [bx, by]) => Math.hypot(bx - ax, by - ay);
export const reach = line => line.reduce((sum, p, i) => i ? sum + gap(line[i - 1], p) : 0, 0);

// The outline is spun round its middle, like clay on a wheel: at 24 heights, half its width is the radius there.
export function body(line, seconds) {
  const xs = line.map(p => p[0]), ys = line.map(p => p[1]), top = Math.min(...ys), tall = (Math.max(...ys) - top) / 2;
  const scale = 1.15 / Math.max((Math.max(...xs) - Math.min(...xs)) / 2, tall * .8, 1);
  const radii = Array.from({ length: 24 }, (_, i) => {
    if (i % 23 === 0) return 0;
    const y = top + tall * (1 - Math.cos(Math.PI * i / 23)), cuts = [];
    line.forEach(([ax, ay], n) => { // the last point joins the first
      const [bx, by] = line[(n + 1) % line.length];
      if (ay <= y !== by <= y) cuts.push(ax + (bx - ax) * (y - ay) / (by - ay));
    });
    return cuts.length ? Math.max(.05, (Math.max(...cuts) - Math.min(...cuts)) / 2 * scale) : .05;
  });
  return {
    shape: [...radii, Math.max(.12, tall * scale)], stretch: .5, bell: .5,
    spikes: clamp((corners(line) - 4) / 8, 0, .9), pulse: clamp((reach(line) / seconds - 150) / 1200, .1),
  };
}
// Sharp turns, counted on 60 evenly spaced points, so a slow hand does not look like a jagged one.
function corners(line) {
  const step = reach(line) / 60, points = [line[0]];
  for (const p of line) while (gap(points.at(-1), p) >= step && step) {
    const from = points.at(-1), k = step / gap(from, p);
    points.push([from[0] + (p[0] - from[0]) * k, from[1] + (p[1] - from[1]) * k]);
  }
  const sharp = points.map((p, i) => {
    const a = points.at(i - 2), b = points[(i + 2) % points.length];
    const turn = Math.atan2(b[1] - p[1], b[0] - p[0]) - Math.atan2(p[1] - a[1], p[0] - a[0]);
    return Math.cos(turn) < .3;
  });
  return sharp.filter((now, i) => now && !sharp.at(i - 1)).length;
}
// Every further line is an arm. They share one length and one curl, so those are the average.
export function limbs(lines, height) {
  const mean = f => lines.reduce((sum, line) => sum + f(line), 0) / lines.length;
  return {
    arms: Math.min(24, lines.length), reach: clamp(mean(reach) / height / 1.5, .1),
    curl: clamp((mean(line => reach(line) / Math.max(8, gap(line[0], line.at(-1)))) - 1) * 1.2),
  };
}
const pick = list => list[Math.floor(Math.random() * list.length)];
let hue = Math.random();
export const hatch = () => {
  const name = pick(["Mur", "Vel", "Tor", "Sil", "Nam", "Quo", "Bri", "Osk"]) + pick(["al", "im", "un", "er", "ov"]) + pick(["a", "o", "i", "ette", "ula"]);
  hue = (hue + .382) % 1; // golden steps: the next one never looks like the last
  return clean({
    name, latin: `${name.replace(/[aeiou]+$/, "")}ia delineata`, note: "Your outline, spun round like clay on a wheel and filled with light.",
    hueA: hue, hueB: (hue + .42) % 1, glow: .85, lobes: 8, ruffle: 0, arms: 0, twist: .15,
  });
};
