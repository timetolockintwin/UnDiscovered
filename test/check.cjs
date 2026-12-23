// The gate before going live.  node test/check.cjs <siteDir> [port]     ONLY=rise,lab limits it to some jobs; VERBOSE=1 lists every contrast reading; KEEP=dir saves frames.
// It judges the page by what a visitor sees and does: frames, geometry, focus, text, history. It uses no class names or ids except the public #links.
// Time is virtual (rAF, timers, Date, performance.now and CSS animations step together), so a slow machine gives the same answer. Native scrolling stays real.
const http = require("http"), fs = require("fs"), path = require("path"), zlib = require("zlib");
const { chromium } = require("playwright");
const site = path.resolve(process.argv[2] || "."), PORT = +(process.argv[3] || process.env.PORT || 8184), DEPS = path.join(__dirname, "../node_modules");
const only = process.env.ONLY?.split(","), t0 = Date.now(), URL0 = `http://localhost:${PORT}/`;
if (!process.argv[2] || !fs.existsSync(site + "/index.html")) { console.error("usage: node test/check.cjs <siteDir> [port]"); process.exit(2) }

let passed = 0; const failed = [];
const check = (name, ok, value) => { ok ? passed++ : failed.push(name); console.log(`${ok ? "PASS" : "FAIL"}  ${name}  [${value}]`) };

/* Server and fonts */
const type = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2", ".json": "application/json" };
const server = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split("?")[0]), f = path.join(site, u === "/" ? "index.html" : u);
  if (u === "/__other") { r.writeHead(200, { "content-type": "text/html" }); return r.end("<title>other</title>elsewhere") }
  if (u === "/favicon.ico") { r.writeHead(204); return r.end() }
  fs.readFile(f, (e, d) => { r.writeHead(e || !f.startsWith(site) ? 404 : 200, { "content-type": type[path.extname(f)] || "application/octet-stream" }); r.end(e ? "" : d) });
});
const fontFile = { a: "anybody/files/anybody-latin-standard-normal.woff2", i: "instrument-sans/files/instrument-sans-latin-wght-normal.woff2", j: "instrument-sans/files/instrument-sans-latin-wght-italic.woff2" };
const face = (family, k, more = "") => `@font-face{font-family:"${family}";font-weight:100 900;font-display:swap;${more}src:url(https://fonts.gstatic.com/${k}) format("woff2")}`;
const fontCss = face("Anybody", "a", "font-stretch:50% 150%;") + face("Instrument Sans", "i") + face("Instrument Sans", "j", "font-style:italic;");

/* In the page: the virtual clock, a layout-shift log and a Claude whose answers the test gives by hand */
const inPage = () => {
  let now = 500, id = 0, frames = new Map(), draw = true; const timers = new Map(), seen = new WeakMap(), epoch = Date.now(), native = setTimeout.bind(window), paint = requestAnimationFrame.bind(window);
  window.__painted = () => new Promise(r => paint(() => paint(() => native(r)))); // the browser has really drawn, so scroll events are out
  performance.now = () => now; Date.now = () => epoch + now;
  window.requestAnimationFrame = f => (frames.set(++id, f), id); window.cancelAnimationFrame = i => frames.delete(i);
  window.setTimeout = (f, ms = 0, ...a) => (timers.set(++id, { at: now + +ms, f, a }), id);
  window.setInterval = (f, ms = 0, ...a) => (timers.set(++id, { at: now + +ms, every: Math.max(1, ms), f, a }), id);
  window.clearTimeout = window.clearInterval = i => timers.delete(i);
  for (const C of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) for (const k of ["drawArrays", "drawArraysInstanced", "drawElements", "drawElementsInstanced"]) {
    const o = C?.prototype[k]; if (o) C.prototype[k] = function (...a) { if (draw) o.apply(this, a) };
  }
  const css = dt => { for (const a of document.getAnimations()) if (a.timeline === document.timeline) {
    if (!seen.has(a)) { a.pause(); seen.set(a, 0) }
    const t = seen.get(a) + dt, end = a.effect.getComputedTiming().endTime; seen.set(a, t); t >= end ? a.finish() : a.currentTime = t } };
  const step = (dt, on) => {
    now += dt; draw = on; css(dt);
    for (const [i, t] of [...timers].sort((a, b) => a[1].at - b[1].at)) if (t.at <= now && timers.has(i)) { t.every ? t.at = now + t.every : timers.delete(i); typeof t.f === "function" && t.f(...t.a) }
    const list = [...frames.values()]; frames.clear(); list.forEach(f => f(now)); css(0);
  };
  // Runs ms of clock time and draws the last frame only, if asked.
  // Long waits take 23 ms steps, still quick enough that no page would take it for a slow machine. window.__all draws every frame: a paused page draws only once.
  window.__run = async (ms, show) => { const n = Math.max(1, Math.round(ms / (ms > 1000 ? 23 : 1000 / 60))); for (let i = 1; i <= n; i++) { step(ms / n, window.__all || show && i === n); if (i % 6 === 0 || i === n) await new Promise(r => native(r)) } };
  window.__pump = () => { const go = () => { step(1000 / 60, false); native(go, 4) }; go() };
  window.__shift = []; new PerformanceObserver(l => l.getEntries().forEach(e => e.hadRecentInput || __shift.push(e.value))).observe({ type: "layout-shift", buffered: true });
};
const mockClaude = () => {
  window.__asks = [];
  window.claude = { use: async what => window.__use === "null" ? null : { json: (prompt, o) => new Promise((ok, no) => __asks.push({ prompt, ok, no })) } }; // ignores the abort signal, as a host might
};

/* Pages */
let browser; const errors = [];
const open = async (label, w, h, o = {}) => {
  const c = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: !!o.touch, isMobile: !!o.touch, deviceScaleFactor: 1, reducedMotion: o.reduced ? "reduce" : "no-preference" });
  const p = await c.newPage(); p.cdp = await c.newCDPSession(p); p.setDefaultTimeout(20000);
  p.on("pageerror", e => errors.push(`${label}: ${e.message}`));
  p.on("console", m => m.type() === "error" && errors.push(`${label}: ${m.text()}`));
  const fonts = new Promise(r => p.fonts = r); if (!o.slowFonts) p.fonts();
  await p.route(u => u.hostname !== "localhost", async r => {
    const u = new URL(r.request().url());
    if (u.hostname === "fonts.googleapis.com") return r.fulfill({ contentType: "text/css", body: fontCss });
    if (u.hostname !== "fonts.gstatic.com") return r.abort();
    await fonts; const f = fontFile[u.pathname.slice(1)];
    return (f ? r.fulfill({ contentType: "font/woff2", headers: { "access-control-allow-origin": "*" }, body: fs.readFileSync(path.join(DEPS, "@fontsource-variable", f)) }) : r.abort()).catch(() => {});
  });
  await p.addInitScript(inPage); if (o.reduced) await p.addInitScript(() => window.__all = true); if (o.init) await p.addInitScript(o.init);
  p.start = async (url = "") => { await p.goto(URL0 + url, { waitUntil: o.slowFonts ? "domcontentloaded" : "load" }); await p.waitForTimeout(250) };
  p.run = (ms, show = false) => p.evaluate(([a, b]) => __run(a, b), [ms, show]);
  p.all = on => p.evaluate(on => window.__all = on, on);
  p.y = () => p.evaluate(() => scrollY);
  p.jump = async y => { await p.evaluate(async y => { scrollTo({ top: y, behavior: "instant" }); await __painted() }, y) };
  p.still = async () => { let a = await p.y(), same = 0, n = 0; while (same < 4 && n++ < 80) { await p.waitForTimeout(120); const b = await p.y(); same = b === a ? same + 1 : 0; a = b } return a }; // until native scrolling rests
  p.reach = async (f, arg) => { for (let i = 0; i < 100; i++) { if (await p.evaluate(f, arg)) break; await p.waitForTimeout(100) } }; // a smooth scroll can start late on a busy machine: up to 10 s
  p.frame = async (ms = 17) => { await p.run(ms, true); await p.waitForTimeout(60); return shot(p, label) };
  await p.start(o.url);
  return p;
};
const shot = async (p, label) => {
  const b = Buffer.from((await p.cdp.send("Page.captureScreenshot", { format: "png" })).data, "base64");
  if (process.env.KEEP) { fs.mkdirSync(process.env.KEEP, { recursive: true }); fs.writeFileSync(`${process.env.KEEP}/${label}-${shot.n = (shot.n || 0) + 1}.png`, b) }
  return png(b);
};
const png = b => { // 8-bit, not interlaced, as Chromium writes them
  let i = 8, w, h, n; const parts = [];
  while (i < b.length) { const len = b.readUInt32BE(i), t = b.toString("latin1", i + 4, i + 8), d = b.subarray(i + 8, i + 8 + len); if (t === "IHDR") { w = d.readUInt32BE(0); h = d.readUInt32BE(4); n = d[9] === 6 ? 4 : 3 } if (t === "IDAT") parts.push(d); i += len + 12 }
  const raw = zlib.inflateSync(Buffer.concat(parts)), row = w * n, px = Buffer.alloc(row * h);
  for (let y = 0; y < h; y++) { const f = raw[y * (row + 1)], s = y * (row + 1) + 1, o = y * row;
    for (let x = 0; x < row; x++) { const A = x >= n ? px[o + x - n] : 0, B = y ? px[o + x - row] : 0, C = x >= n && y ? px[o + x - row - n] : 0; let v = raw[s + x];
      if (f === 1) v += A; else if (f === 2) v += B; else if (f === 3) v += (A + B) >> 1; else if (f === 4) { const q = A + B - C, a = Math.abs(q - A), c = Math.abs(q - B), d = Math.abs(q - C); v += a <= c && a <= d ? A : c <= d ? B : C }
      px[o + x] = v } }
  return { w, h, n, px };
};
// How different two frames look: mean colour of a 12 x 8 grid, average distance per channel, 0 to 255.
const grid = f => { const s = new Float64Array(288), c = new Float64Array(96); for (let y = 0; y < f.h; y += 2) for (let x = 0; x < f.w; x += 2) { const k = (y * 8 / f.h | 0) * 12 + (x * 12 / f.w | 0), i = (y * f.w + x) * f.n; c[k]++; for (let j = 0; j < 3; j++) s[k * 3 + j] += f.px[i + j] } return s.map((v, i) => v / c[i / 3 | 0]) };
const diff = (a, b) => { a = grid(a); b = grid(b); return +(a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / 288).toFixed(1) };
const PLAYS = 18, RESTS = 9, CALM = 15; // an opening differs from the resting scene by more than PLAYS; a living scene from itself by less than RESTS, or CALM while its animal is still arriving
const centre = async loc => { const b = await loc.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2] };
const click = async (p, loc, n = 1) => p.mouse.click(...await centre(loc), { clickCount: n });
const tap = async (p, loc) => p.touchscreen.tap(...await centre(loc));
const back = p => p.getByRole("link", { name: "Back to the surface" }), pause = p => p.getByRole("button", { name: /(pause|play) motion/i });
const end = p => p.context().close();

const sizes = [[1440, 900], [700, 850], [390, 844]], jobs = {};

/* A visit at each size */
const lum = (r, g, b) => { const f = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b) };
const readText = () => { // every line of text that is on screen, at rest, and not covered
  const out = [], cv = new OffscreenCanvas(1, 1).getContext("2d", { willReadFrequently: true });
  const rgba = c => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255] };
  const add = (e, text, rects, cs) => {
    let a = 1, x = e; for (; x; x = x.parentElement) a *= +getComputedStyle(x).opacity;
    if (a < .97 || getComputedStyle(e).visibility !== "visible") return; // fading out on purpose
    for (const r of rects) {
      if (r.width < 2 || r.top < 0 || r.bottom > innerHeight || r.right < 0 || r.left > innerWidth) continue;
      if (getComputedStyle(e).pointerEvents !== "none") for (const f of [.02, .5, .98]) { const hit = document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), r.top + r.height * f); if (!hit || !(hit.contains(e) || e.contains(hit)) || (hit !== e && hit.matches("header, header *") && !e.closest("header"))) { r.skip = 1 } }
      if (r.skip) continue;
      const px = parseFloat(cs.fontSize); out.push({ text: text.trim().slice(0, 24), c: rgba(cs.color), large: px >= 24 || px >= 18.66 && +cs.fontWeight >= 700, x: r.left, y: r.top, w: r.width, h: r.height, cut: r.left < -2 || r.right > innerWidth + 2 });
    }
  };
  const walk = document.createTreeWalker(document.body, 4);
  for (let n; n = walk.nextNode();) { const e = n.parentElement; if (!n.data.trim() || e.closest("script,style,noscript,[hidden]")) continue; const r = document.createRange(); r.selectNodeContents(n); add(e, n.data, [...r.getClientRects()], getComputedStyle(e)) }
  for (const e of document.querySelectorAll("input:not([type=range]), textarea")) add(e, e.value || e.placeholder, [e.getBoundingClientRect()], e.value ? getComputedStyle(e) : getComputedStyle(e, "::placeholder"));
  return out;
};
const contrast = (img, t) => { // the worst twentieth of the pixels behind one line
  const v = []; for (let y = Math.max(0, t.y | 0); y < Math.min(img.h, t.y + t.h); y++) for (let x = Math.max(0, t.x | 0); x < Math.min(img.w, t.x + t.w); x++) {
    const i = (y * img.w + x) * img.n, b = [img.px[i], img.px[i + 1], img.px[i + 2]], A = t.c[3], l = lum(...b), k = lum(...b.map((q, j) => t.c[j] * A + q * (1 - A))); v.push((Math.max(l, k) + .05) / (Math.min(l, k) + .05)) }
  return v.length ? v.sort((a, b) => a - b)[v.length * .05 | 0] : 99;
};
for (const [w, h] of sizes) jobs[`visit${w}`] = async () => {
  const at = `${w}x${h}`, touch = w < 500, p = await open(`visit ${at}`, w, h, { slowFonts: true, touch });
  const early = await p.frame(500); p.fonts(); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(150);
  await p.run(5000); const rest = await p.frame(), later = await p.frame(4000);
  check(`${at} Plunge plays on a fresh visit`, diff(early, rest) > PLAYS, `early vs rest ${diff(early, rest)}, needs > ${PLAYS}`);
  check(`${at} Plunge is over within 5.5 s and does not repeat`, diff(rest, later) < RESTS, `rest vs 4 s later ${diff(rest, later)}, needs < ${RESTS}`);
  const cls = await p.evaluate(() => __shift.reduce((a, b) => a + b, 0));
  check(`${at} opening layout shift, fonts arriving late`, cls < .05, `CLS ${cls.toFixed(4)}, needs < .05`);

  const spots = await p.evaluate(() => { const out = [], max = document.documentElement.scrollHeight - innerHeight, seen = new Set();
    for (const s of document.querySelectorAll("main > section, main ~ footer")) { const r = s.getBoundingClientRect(), top = r.top + scrollY, room = Math.max(0, r.height - innerHeight), name = s.id || "footer";
      for (const f of room > 40 ? [0, .5, .95] : [0]) { const y = Math.round(Math.min(max, top + room * f)); if (!seen.has(name + y)) { seen.add(name + y); out.push([name, y]) } } } return out });
  const side = [], small = new Map(), cut = new Set(), zones = {};
  for (const [zone, y] of spots) {
    await p.jump(y); await p.run(2500);
    const o = await p.evaluate(() => { const y = scrollY, d = document.documentElement; scrollTo({ left: 200, top: y, behavior: "instant" }); const x = scrollX; scrollTo({ left: 0, top: y, behavior: "instant" }); return Math.max(x, d.scrollWidth - d.clientWidth) });
    if (o > 0) side.push(`${zone} ${o}px`);
    if (w < 800) for (const [t, a, b] of await p.evaluate(() => [...document.querySelectorAll("a, button, input, select, textarea, [role=button], summary")].map(e => { const r = e.getBoundingClientRect(); return [e.ariaLabel || e.textContent.trim() || e.placeholder || e.type, r.width, r.height, r.width && r.bottom > 0 && r.top < innerHeight] }).filter(x => x[3]))) if (Math.min(a, b) < 43.9) small.set(t, `${Math.round(a)}x${Math.round(b)}`);
    // The same frame without its glyphs. Shadows stay; a drop-shadow filter would vanish with them, so it becomes a text-shadow.
    const items = await p.evaluate(readText);
    await p.evaluate(() => { const s = document.createElement("style"); s.id = "__hide"; s.textContent = "*,*::before,*::after,::placeholder{transition:none!important}*,::placeholder{color:transparent!important;caret-color:transparent!important}"; 
      for (const e of document.querySelectorAll("body *")) { const f = getComputedStyle(e).filter; if (!f.includes("drop-shadow")) continue; const all = [...f.matchAll(/drop-shadow\((rgba?\([^)]*\)|color\([^)]*\)) (\S+) (\S+) ([\d.]+)px\)/g)].map(m => `${m[1]} ${m[2]} ${m[3]} ${m[4] * 2}px`); e.setAttribute("data-shade", ""); s.textContent += `[data-shade], [data-shade] *{filter:none!important;text-shadow:${all.join()}!important}` }
      document.head.append(s) });
    const img = await p.frame();
    await p.evaluate(() => { document.getElementById("__hide").remove(); document.querySelectorAll("[data-shade]").forEach(e => e.removeAttribute("data-shade")) });
    for (const t of items) { if (t.cut) cut.add(`${zone} "${t.text}"`); const c = contrast(img, t), need = t.large ? 3 : 4.5, z = zones[zone] ??= { n: 0, worst: null, bad: [] }; z.n++;
      const text = `"${t.text}" ${c.toFixed(2)} of ${need} at y ${y}`; if (process.env.VERBOSE) console.log(`      ${at} ${zone} ${text}`);
      if (!z.worst || c / need < z.worst[0]) z.worst = [c / need, text]; if (c < need - .05) z.bad.push(text) }
  }
  check(`${at} no sideways scroll at ${spots.length} places`, !side.length, side.join(", ") || "0px everywhere");
  check(`${at} no text cut off at the sides`, !cut.size, [...cut].slice(0, 4).join(", ") || "none");
  if (w < 800) check(`${at} touch targets at least 44px`, !small.size, [...small].map(s => s.join(" ")).join(", ") || "all");
  for (const [zone, z] of Object.entries(zones)) check(`${at} contrast in ${zone}, ${z.n} lines`, !z.bad.length, z.bad.length > 1 ? `${z.bad.length} low: ${z.bad.slice(0, 3).join("; ")}` : `worst ${z.worst[1]}`);

  if (fs.existsSync(DEPS + "/axe-core/axe.min.js")) {
    await p.evaluate(() => __pump()); const found = [];
    await p.evaluate(fs.readFileSync(DEPS + "/axe-core/axe.min.js", "utf8"));
    for (const y of [0, 1e6]) { await p.jump(y); await p.waitForTimeout(400); found.push(...await p.evaluate(async () => (await axe.run(document, { resultTypes: ["violations"] })).violations.map(v => `${v.id} x${v.nodes.length} ${v.nodes[0].target}`))) }
    check(`${at} axe-core, top and bottom`, !found.length, [...new Set(found)].join("; ") || "0 violations");
  } else console.log(`SKIP  ${at} axe-core is not installed: run npm install`);
  await end(p);
};

/* When the Plunge must not play */
const W = 480, H = 400;
const quiet = async (name, p, more) => { // from the first frame on, nothing but the living scene
  const a = await p.frame(300), b = await p.frame(500); await p.run(4500); const c = await p.frame(), d = Math.max(diff(a, c), diff(b, c)), ok = more ? await more(p) : true;
  check(`No Plunge ${name}`, d < CALM && ok, `early vs rest ${d}, needs < ${CALM}${more ? `, state ${ok ? "right" : "WRONG"}` : ""}`);
};
jobs.noplay = async () => {
  let p = await open("reload", W, H); await p.run(6000); await p.reload(); await p.waitForTimeout(250); await quiet("on reload", p);
  await p.jump(1500); await p.run(1500); await p.reload(); await p.waitForTimeout(400); await quiet("on a reload half-way down, which keeps its place", p, async p => Math.abs(await p.y() - 1500) < 5);
  await p.jump(1500); await p.run(500); await p.goto(URL0 + "__other"); await p.evaluate(() => sessionStorage.clear()); await p.goBack(); await p.waitForTimeout(400);
  await quiet("on coming back with a restored scroll, session forgotten", p, async p => Math.abs(await p.y() - 1500) < 5); await end(p);
};
jobs.noplay2 = async () => {
  let p = await open("hash", W, H, { url: "#abyss" }); await quiet("with #abyss, which opens on its zone", p, p => p.evaluate(() => Math.abs(document.getElementById("abyss").getBoundingClientRect().top) < innerHeight / 2)); await end(p);
  p = await open("reduced", W, H, { reduced: true }); await quiet("with reduced motion, which starts paused", p, async p => /play/i.test(await pause(p).innerText()));
  await p.jump(1e6); await p.run(500); await click(p, back(p)); await p.waitForFunction(() => scrollY === 0).catch(() => {}); await p.evaluate(() => __painted()); await p.run(50); const a = await p.frame(100); await p.run(3000); const b = await p.frame();
  check("Reduced motion: Back to the surface goes straight up", await p.y() === 0 && diff(a, b) < RESTS, `scroll ${await p.y()}, 150 ms vs rest ${diff(a, b)}`); await end(p);
  p = await open("no WebGL", W, H, { init: () => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { return /webgl/.test(k) ? null : g.call(this, k, ...a) } } });
  await quiet("without WebGL", p); const f = p.locator("figure"), was = await f.innerText(); await p.jump(1e6); await p.run(500);
  await p.locator("#presets button").nth(1).evaluate(e => e.scrollIntoView({ block: "end", behavior: "instant" })); await click(p, p.locator("#presets button").nth(1)); await p.run(300);
  check("No WebGL: the presets still answer", await f.innerText() !== was, (await f.innerText()).replace(/\s+/g, " ").slice(0, 40));
  await p.jump(1e6); await p.run(200); await click(p, back(p)); await p.waitForTimeout(300); await p.run(3000); await p.reach(() => scrollY === 0); check("No WebGL: Back to the surface works", await p.y() === 0, `scroll ${await p.y()}`); await end(p);
};

/* Skipping it */
const skips = {
  wheel: [async p => { await p.mouse.move(200, 200); await p.mouse.wheel(0, 60) }, async p => [await p.y() > 20, `scrolled ${await p.y()}`]],
  "key ArrowDown": [p => p.keyboard.press("ArrowDown"), async p => [await p.y() > 10, `scrolled ${await p.y()}`]],
  "key Tab": [p => p.keyboard.press("Tab"), async p => p.evaluate(() => [document.activeElement !== document.body, `focus on "${document.activeElement.textContent.trim().slice(0, 20)}"`])],
  "click on Pause": [p => click(p, pause(p)), async p => [/play/i.test(await pause(p).innerText()), `button says "${await pause(p).innerText()}"`]],
  "tap on Pause": [p => tap(p, pause(p)), async p => [/play/i.test(await pause(p).innerText()), `button says "${await pause(p).innerText()}"`], true],
};
const skip = names => async () => { for (const n of names) {
  const [act, effect, touch] = skips[n], p = await open(`skip ${n}`, W, H, { touch });
  const a = await p.frame(500); if (/Pause/.test(n)) await p.all(true); await act(p); await p.waitForTimeout(150); if (/wheel|Arrow/.test(n)) await p.reach(() => scrollY > 0); await p.still(); const b = await p.frame(200), [ok, what] = await effect(p); await p.run(3000); const c = await p.frame();
  check(`Skip by ${n}: over 200 ms later`, diff(a, c) > PLAYS && diff(b, c) < RESTS, `before ${diff(a, c)} (> ${PLAYS}), 200 ms after ${diff(b, c)} (< ${RESTS})`); check(`Skip by ${n}: the input still counts`, ok, what); await end(p);
} };
jobs.skip1 = skip(["wheel", "key ArrowDown", "key Tab"]);
jobs.skip2 = async () => { await skip(["click on Pause", "tap on Pause"])();
  for (const touch of [false, true]) { const p = await open("skip to the lab", W, H, { touch }); await p.run(500); const link = p.locator("main > section").first().getByRole("link"); await (touch ? tap : click)(p, link); await p.run(400); await p.reach(() => Math.abs(document.getElementById("lab").getBoundingClientRect().top) < 100); await p.run(500);
    const top = await p.evaluate(() => Math.round(document.getElementById("lab").getBoundingClientRect().top)); check(`Skip by a ${touch ? "tap" : "click"} on the main link: arrives at the lab`, Math.abs(top) < H / 2, `lab top at ${top}px`); await end(p) } };

/* Pause */
jobs.pause = async () => {
  const p = await open("pause", W, H); await p.run(6000); const same = (a, b) => { let n = 0; for (let i = 0; i < a.px.length; i++) n += Math.abs(a.px[i] - b.px[i]) > 8; return n };
  const live = same(await p.frame(), await p.frame(700)); await p.all(true); await click(p, pause(p)); await p.run(300); const a = await p.frame(), label = await pause(p).innerText(), held = same(a, await p.frame(1500));
  check("Pause stops every pixel", live > 200 && held === 0 && /play/i.test(label), `moving ${live} px before, ${held} px after, "${label}"`);
  await p.all(false); await click(p, pause(p)); await p.run(500); const again = same(await p.frame(), await p.frame(700)); check("Play starts it again", again > 200, `${again} px moving, "${await pause(p).innerText()}"`); await end(p);
};

/* Rise */
for (const [w, h] of sizes) jobs[`rise${w}`] = async () => {
  const at = `${w}x${h}`, touch = w < 500, p = await open(`rise ${at}`, w, h, { touch }); await p.run(6000); const top = await p.frame();
  for (const how of touch ? ["tap", "tap"] : w > 1000 ? ["click", "Enter"] : ["click"]) {
    const n = (p.n = (p.n || 0) + 1), name = `${at} Rise ${n > 1 ? "again " : ""}by ${how}`; await p.jump(1e6); await p.run(2500); const low = await p.still();
    if (how === "Enter") { await back(p).focus(); await p.keyboard.press("Enter") } else await (touch ? tap : click)(p, back(p));
    await p.waitForTimeout(150); const a = await p.frame(150), b = await p.frame(550), stray = await p.y(); await p.run(4300); const c = await p.frame();
    check(`${name}: plays, then rests at the surface`, diff(b, c) > PLAYS && diff(a, b) > 3 && diff(c, top) < CALM && await p.y() === 0, `at 700 ms ${diff(b, c)} from rest (> ${PLAYS}), rest vs first visit ${diff(c, top)} (< ${CALM}), scroll ${await p.y()}`);
    const letters = await p.evaluate(() => { const r = document.querySelector("h1").getBoundingClientRect(); return [document.querySelectorAll("h1").length, r.left >= -2 && r.right <= innerWidth + 2 && r.width > innerWidth / 2 && r.bottom < innerHeight, [...document.querySelectorAll("main, footer, h1, h1 *")].every(e => getComputedStyle(e).opacity === "1")] });
    check(`${name}: leaves the page whole`, letters[0] === 1 && letters[1] && letters[2], `h1 count ${letters[0]}, title in place ${letters[1]}, opaque ${letters[2]}`);
    if (!touch) { await p.keyboard.press("Tab"); const f = await p.evaluate(() => { const e = document.activeElement, r = e.getBoundingClientRect(); return [e !== document.body && !e.closest("footer") && !!e.closest("header, main > section:first-child, body > a") || !!e.closest("body > a"), e.textContent.trim().slice(0, 24), scrollY] }); check(`${name}: the next Tab starts at the top`, f[0] && f[2] < h / 2, `focus on "${f[1]}"`) }
    await p.evaluate(() => history.back()); await p.waitForTimeout(300); await p.run(200); await p.reach(low => Math.abs(scrollY - low) < 5, low); const y = await p.y();
    check(`${name}: the Back button returns to the bottom`, Math.abs(y - low) < h / 2, `scroll ${Math.round(y)}, was ${Math.round(low)}`);
  }
  await end(p);
};

/* The lab */
const animal = { name: "Rainlight carriage", latin: "Currus pluvialis", note: "Long lit windows run down its side.", depth: 4200, hueA: .12, hueB: .6, glow: .9, bell: .3, lobes: 0, ruffle: .1, arms: 20, reach: .9, curl: .1, spikes: 0, twist: .2, pulse: .3, stretch: .95 };
const labPage = async (label, w, h, o) => {
  const p = await open(label, w, h, { url: "#lab", init: mockClaude, ...o }); await p.run(1000);
  p.pad = p.locator("#pad"); p.presets = p.locator("#presets button");
  p.said = async () => (await p.getByRole("status").innerText()).trim(); p.card = async () => (await p.locator("figure").evaluate(e => e.textContent)).replace(/\s+/g, " ");
  p.press = async (l, n) => { await l.evaluate(e => e.scrollIntoView({ block: "center", behavior: "instant" })); await p.waitForTimeout(80); await click(p, l, n); await p.run(100) };
  p.draw = async (points, touch, end = "touchEnd") => { await p.pad.evaluate(e => e.scrollIntoView({ block: "end", behavior: "instant" })); let b; // a smooth scroll may still be running: aim once the pad stands still
    for (let still = 0; still < 3;) { await p.pad.evaluate(e => e.scrollIntoView({ block: "end", behavior: "instant" })); const was = b?.y; await p.waitForTimeout(80); b = await p.pad.boundingBox(); still = b.y === was ? still + 1 : 0 }
    const k = b.width / 320, at = points.map(([x, y]) => [b.x + x * k, b.y + y * k]);
    if (touch) { const t = (type, q) => p.cdp.send("Input.dispatchTouchEvent", { type, touchPoints: q ? [{ x: q[0], y: q[1] }] : [] }); await t("touchStart", at[0]); for (const q of at.slice(1)) { await t("touchMove", q); await p.run(33) } await t(end); }
    else { await p.mouse.move(...at[0]); await p.mouse.down(); for (const q of at.slice(1)) { await p.mouse.move(...q); await p.run(33) } await p.mouse.up() } await p.run(100) }; p.asks = () => p.evaluate(() => __asks.length);
  p.reply = async (how, v) => { await p.evaluate(([how, v]) => { const a = __asks.at(-1); how === "ok" ? a.ok(v) : a.no(Object.assign(new Error(v), { code: v })) }, [how, v]); await p.waitForTimeout(50); await p.run(300) };
  return p;
};
const ring = (n, rx, ry = rx, spike = 1) => Array.from({ length: n + 1 }, (_, i) => { const a = i / n * 2 * Math.PI, r = i % 2 ? spike : 1; return [160 + rx * r * Math.sin(a), 110 - ry * r * Math.cos(a)] });
const saved = p => p.evaluate(() => JSON.parse(localStorage.undiscovered).creature);
jobs.lab = async () => {
  const p = await labPage("lab", 1000, 700); const was = await p.card();
  await p.draw([[100, 100]]); await p.draw([[100, 100], [102, 101]]); check("Lab: a dot grows nothing", await p.card() === was && !/alive/.test(await p.said()));
  await p.draw(ring(24, 80)); let g = await saved(p), card = await p.card(); const name = g.name;
  check("Lab: a circle becomes a ball", card !== was && card.includes(name) && Math.abs(g.shape[24] - 1.15) < .05 && Math.abs(Math.max(...g.shape.slice(0, 24)) - 1.15) < .05 && Math.abs(g.shape[6] - 1.15 * Math.sin(Math.PI * 6 / 23)) < .08 && !g.arms && !g.spikes, `height ${g.shape[24].toFixed(2)}, widest ${Math.max(...g.shape.slice(0, 24)).toFixed(2)}, spikes ${g.spikes}`);
  for (const x of [120, 160, 200]) await p.draw([[x, 180], [x, 205], [x, 235]]); g = await saved(p); check("Lab: three lines, three straight arms, same animal", g.arms === 3 && g.curl === 0 && g.name === name && /3 arms/.test(await p.said()), await p.said());
  await p.getByRole("slider", { name: /colou?r/i }).fill("100"); await p.draw([[140, 180], [140, 230]]); g = await saved(p); check("Lab: a slider set between lines survives the next line", g.hueA === 1 && g.arms === 4, `colour ${g.hueA}, ${g.arms} arms`);
  for (let i = 0; i < 24; i++) await p.draw([[100 + i * 5, 180], [100 + i * 5, 200]]); g = await saved(p); check("Lab: never more than 24 arms", g.arms === 24);
  card = await p.card(); await p.reload(); await p.waitForTimeout(300); await p.run(500); check("Lab: a drawn animal survives a reload", await p.card() === card && JSON.stringify((await saved(p)).shape) === JSON.stringify(g.shape));
  await p.draw(ring(16, 90, 90, .4)); g = await saved(p); check("Lab: after that a new line is a new body, and a star is spiny", g.name !== name && g.spikes > .3 && !g.arms, `spikes ${g.spikes}`);
  await p.press(p.locator("#clear")); check("Lab: Start over clears the pad and hides itself", await p.locator("#pad path").count() === 0 && await p.locator("#clear").isHidden());
  for (const [what, l] of Object.entries({ "flat line": [[20, 100], [160, 100], [300, 100]], "upright line": [[160, 10], [160, 120], [160, 230]], scribble: Array.from({ length: 40 }, (_, i) => [160 + 150 * Math.sin(i * 2.3), 120 + 110 * Math.cos(i * 3.7)]), "outside the pad": [[160, 20], [500, 100], [160, 230], [-90, 100]] })) { await p.draw(l); g = await saved(p); check(`Lab ${what}: still a sound animal`, g.shape.every(n => Number.isFinite(n) && n >= 0 && n <= 2) && !/NaN|undefined/.test(await p.card())); await p.press(p.locator("#clear")) }
  await p.draw(ring(24, 80)); await p.press(p.presets.nth(3)); g = await saved(p); check("Lab preset: replaces the drawing", /Hushflake/.test(await p.card()) && !g.shape && await p.locator("#pad path").count() === 0);
  check("Lab: Claude is never asked", await p.asks() === 0 && !/claude/i.test(await p.evaluate(() => document.body.innerText)));
  await end(p);
};
jobs.pad = async () => {
  const p = await labPage("pad", 390, 844, { touch: true }); await p.draw([[160, 100], [160, 110]], true); const y = await p.y();
  await p.draw(ring(24, 80), true); let g = await saved(p); check("Pad under a finger: the page stays put and the body follows", Math.abs(await p.y() - y) < 1 && g.shape, `page moved ${Math.abs(await p.y() - y)}px`);
  await p.draw([[160, 230], [160, 60]], true); check("Pad: an upward arm does not scroll", Math.abs(await p.y() - y) < 1 && (await saved(p)).arms === 1);
  const card = await p.card(), n = await p.locator("#pad path").count(); await p.draw([[100, 180], [100, 230]], true, "touchCancel"); check("Pad: a cancelled touch leaves no trace", await p.card() === card && await p.locator("#pad path").count() === n);
  await end(p);
};

/* Sliders under a finger. Safari does not hold the page still when text above changes height, so that help is switched off here too. */
jobs.sliders = async () => {
  const p = await labPage("sliders", 390, 844, { touch: true }); await p.addStyleTag({ content: "*{overflow-anchor:none!important}" });
  const all = p.getByRole("slider"), count = await all.count(), names = await all.evaluateAll(l => l.map(e => e.ariaLabel || e.labels?.[0]?.textContent));
  const worst = {}, off = [], shown = []; const touch = (type, x, y) => p.cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
  const ways = { straight: [0, 0], "diagonal up": [-.7, 0], "diagonal down": [.7, 0], "a slip up, then across": [0, -14] };
  for (const [way, [slope, slip]] of Object.entries(ways)) { worst[way] = [0, 0, ""];
    for (let i = 0; i < count; i++) for (const to of way === "straight" ? [.02, .98, .3] : [.98, .02]) {
      const s = all.nth(i); await s.evaluate(e => { const r = e.getBoundingClientRect(); scrollBy({ top: r.top - innerHeight * .72, behavior: "instant" }) }); await p.waitForTimeout(60); await p.run(300);
      const state = () => s.evaluate(e => [e.getBoundingClientRect().top, scrollY, (e.value - e.min) / (e.max - e.min)]); const b = await s.boundingBox(), [top, y0, v] = await state(), R = 8, X = f => b.x + R + f * (b.width - 2 * R), y = b.y + b.height / 2, dx = X(to) - X(v); let moved = 0, paged = 0;
      await touch("touchStart", X(v), y); if (slip) for (const k of [.4, .7, 1]) await touch("touchMove", X(v), y + slip * k);
      for (let k = 1; k <= 12; k++) { await touch("touchMove", X(v) + dx * k / 12, y + slip + slope * Math.min(130, Math.abs(dx)) * k / 12); if (k % 2 === 0) { await p.run(33); const [t, sy] = await state(); moved = Math.max(moved, Math.abs(t - top)); paged = Math.max(paged, Math.abs(sy - y0)) } }
      const [, , now] = await state(); await touch("touchEnd"); await p.run(100); await p.waitForTimeout(40);
      const [t2, y2] = await state(); moved = Math.max(moved, Math.abs(t2 - top)); paged = Math.max(paged, Math.abs(y2 - y0));
      if (moved + paged > worst[way][0] + worst[way][1]) worst[way] = [moved, paged, names[i]];
      const steps = await s.evaluate(e => (e.max - e.min) / (e.step || 1)); if (Math.abs(now - to) > .05 + 1 / steps) off.push(`${names[i]} ${way}: finger ${to}, value ${now.toFixed(2)}`);
      if (!await s.evaluate(e => (e.closest("label") || e.parentElement).textContent.includes(e.value))) shown.push(names[i]);
    } }
  for (const [way, [m, s, n]] of Object.entries(worst)) check(`Slider drag, ${way}: nothing moves under the finger`, m <= 1 && s <= 1, `slider moved ${m.toFixed(1)}px, page scrolled ${s.toFixed(1)}px${n ? `, worst on ${n}` : ""}`);
  check("Slider values follow the finger", !off.length, off.length ? `${off.length} off: ${off.slice(0, 3).join("; ")}` : `${count} sliders`); check("Slider numbers on the page match", !shown.length, shown.join(", ") || "all");
  const colour = p.getByRole("slider", { name: /colou?r/i }); await colour.focus(); await p.keyboard.press("End"); await p.run(500); const set = await colour.inputValue(); await p.reload(); await p.waitForTimeout(300); await p.run(500);
  check("Colour 100 survives a reload", set === "100" && await colour.inputValue() === "100", `${set}, then ${await colour.inputValue()}`); await end(p);
};

/* Damage */
jobs.storage = async () => {
  const p = await labPage("storage", W, 700), keys = await (async () => { await p.press(p.presets.nth(1)); await p.run(100); return p.evaluate(() => Object.entries(localStorage)) })(), bad = [];
  const wrong = v => Array.isArray(v) ? {} : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, wrong(x)])) : typeof v === "number" ? "x" : null;
  for (const [name, make] of Object.entries({ "cut short": v => v.slice(0, v.length / 2), empty: () => "", null: () => "null", number: () => "7", array: () => "[]", "empty object": () => "{}", "wrong types": v => { try { return JSON.stringify(wrong(JSON.parse(v))) } catch { return "x" } } })) {
    const mine = () => errors.filter(e => e.startsWith("storage:")), n = mine().length; await p.evaluate(l => l.forEach(([k, v]) => localStorage[k] = v), keys.map(([k, v]) => [k, make(v)])); await p.reload(); await p.waitForTimeout(200); await p.run(300);
    const s = await p.evaluate(() => [document.querySelector("figure").innerText.trim(), [...document.querySelectorAll("input")].map(e => e.value).join()]); await p.press(p.presets.nth(2)); const ok = mine().length === n && s[0].length > 10 && !/NaN|undefined|\[object|null/.test(s.join()) && (await p.locator("figure").innerText()).trim() !== s[0];
    if (!ok) bad.push(`${name}: ${(mine()[n] || s.join(" | ")).replace(/\s+/g, " ").slice(0, 90)}`);
  }
  check("Corrupt localStorage, 7 kinds: the page still works", keys.length && !bad.length, bad.join("; ") || `keys tried: ${keys.map(k => k[0])}`); await end(p);
};
jobs.context = async () => {
  const lose = p => p.evaluate(() => { const c = [...document.querySelectorAll("canvas")].map(c => c.getContext("webgl2") || c.getContext("webgl")).find(Boolean); window.__x = c.getExtension("WEBGL_lose_context"); __x.loseContext() });
  let p = await open("context loss", W, H, { url: "#midnight" }); await p.run(4000); const a = await p.frame(); await lose(p); await p.waitForTimeout(200); await p.run(500); const y = await p.y(), words = () => p.evaluate(() => document.body.innerText), was = await words(); await p.jump(y + 200); await p.run(1000); const alive = await words() !== was; await p.jump(y); await p.run(1500);
  const lost = await p.frame(); await p.evaluate(() => __x.restoreContext()); await p.waitForTimeout(300); await p.run(2500); const c = await p.frame();
  check("Context lost and restored: the scene returns", alive && diff(a, c) < RESTS && diff(a, c) < Math.max(3, diff(a, lost)), `lost ${diff(a, lost)}, restored ${diff(a, c)} from before (< ${RESTS}), depth still counts while lost ${alive}`); await end(p);
  p = await open("context loss in Plunge", W, H); await p.run(600); await lose(p); await p.waitForTimeout(200); await p.run(5000); await p.evaluate(() => __x.restoreContext()); await p.waitForTimeout(300); await p.run(2500); const d = await p.frame(); await end(p);
  p = await open("no loss", W, H); await p.run(6000); const e = await p.frame(); check("Context lost during the Plunge: the surface still arrives", diff(d, e) < RESTS, `${diff(d, e)} from a normal visit (< ${RESTS})`); await end(p);
};

(async () => {
  await new Promise((ok, no) => server.once("error", no).listen(PORT, ok));
  browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const first = ["visit1440", "visit700", "visit390", "rise1440", "noplay", "sliders"], list = [...new Set([...first, ...Object.keys(jobs)])].filter(k => !only || only.some(o => k.startsWith(o)));
  const worker = async () => { for (let k; k = list.shift();) { const t = Date.now(); try { await jobs[k]() } catch (e) { check(`${k} ran to its end`, false, e.message.split("\n")[0].slice(0, 200)) } if (process.env.VERBOSE) console.log(`      ${k} took ${((Date.now() - t) / 1000).toFixed(0)} s`) } };
  await Promise.all([1, 2, 3, 4].map(worker));
  const real = [...new Set(errors)]; check("No console or page errors in any visit", !real.length, real.slice(0, 5).join(" | ") || "0");
  console.log(`\n${passed + failed.length} checks, ${failed.length} failed, ${((Date.now() - t0) / 1000).toFixed(0)} s${failed.length ? "\n  " + failed.join("\n  ") : ""}`);
  await browser.close(); server.close(); process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2) });
