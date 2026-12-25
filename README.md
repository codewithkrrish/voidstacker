# voidstacker

Drop and stack falling blocks into a gravity well before the stack crosses the line.

I kept coming back to those old tower-stacking games where one sloppy drop ruins everything after it. So I made my own version: blocks fall into a well, you slide them into place, and whatever hangs over the edge of the block below gets sheared off. No rotate button, no hold piece. Just positioning, and the fall getting faster every five blocks.

## Play it

Open `index.html` in a browser — that's it, there's no build step. Or clone and serve it:

```bash
git clone https://github.com/codewithkrrish/voidstacker.git
cd voidstacker
npm start          # serves on http://localhost:4173
```

Any static file server works too (`python3 -m http.server` is fine).

## Controls

| Input | Action |
|---|---|
| Left / Right arrows, or A / D | Slide the falling block |
| Space / Down arrow | Hard drop |
| P | Pause |
| Tap left/right side of the well | Slide (touch) |
| Swipe down on the well | Hard drop (touch) |

There are also on-screen buttons if you prefer clicking.

## How scoring works

- 10 points for every cell of a landed block that survives the shear
- Land exactly flush with the block below for a "perfect": +25 × your current combo
- Chain perfects to grow the combo; one imperfect landing resets it
- Miss the stack entirely, or stack all the way up to the line, and the run ends

Your best score is saved in `localStorage`. Nothing leaves your browser.

## Project structure

```
index.html          the page (game up front, how-to-play, scoring)
style.css           all styling, responsive, respects prefers-reduced-motion
logic.js            pure game rules — no DOM, fully unit tested
app.js              canvas rendering, input, sound (WebAudio, toggleable)
tests/logic.test.mjs  node:test suite for the rules
```

The split is deliberate: `logic.js` knows nothing about canvas or keyboards, so the rules (shearing, combos, levels, game over) are tested directly:

```bash
npm test
```

## Honest limitations

- Block widths are partly luck — a run of narrow blocks at high speed is genuinely hard, and I decided that's fine rather than tuning it into boredom.
- Sound is simple WebAudio beeps. There's a toggle; I use it myself.
- Best score is per-browser. No leaderboard, because that needs a server and this game doesn't.

## License

MIT — see [LICENSE](LICENSE).

Made by [Krrish](https://github.com/codewithkrrish) · [Instagram @espreesio](https://www.instagram.com/espreesio)
