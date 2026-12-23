# Undiscovered

Scroll from the ocean surface to the bottom of the Mariana Trench. One living creature changes into a different imagined animal in each zone. At the bottom, draw your own: one line becomes a glowing 3D body, and every further line becomes an arm.

Plain HTML, CSS and JavaScript with raw WebGL2. No framework, no build step, no AI, no server.

**Live:** https://claude.ai/artifact/94HM14wJRv9aFWH7YX3TDn

## Run it

```sh
npm start   # needs Python 3; then open http://localhost:8000
```

Any static file server works. Opening `index.html` straight from disk does not, because browsers block script modules there.

## Files

| File | What it does |
|---|---|
| `index.html` | The page and its words |
| `style.css` | Layout, type and colour |
| `app.js` | Scrolling, the lab, the drawing pad and the two openings |
| `sea.js` | The water and the creature, in WebGL2 |
| `lab.js` | The animals, and the geometry that turns a drawing into one |
| `test/check.cjs` | Automatic checks in a real browser |
| `docs/` | The spec, research and review notes |

## Test it

```sh
npm install
npx playwright install chromium
npm test
```

It has been checked in Chromium only, not yet in Safari, Firefox or on a real phone.
