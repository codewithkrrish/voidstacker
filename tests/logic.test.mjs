import { test } from "node:test";
import assert from "node:assert/strict";
import {
  COLS,
  ROWS,
  START_WIDTH,
  createGame,
  move,
  tick,
  drop,
  landingRow,
  tickMs,
  nextWidth,
} from "../logic.js";

// rng that always returns the same roll, for predictable widths.
const fixed = (v) => () => v;

test("new game spawns a centred starting block", () => {
  const g = createGame(fixed(0.9));
  assert.equal(g.falling.width, START_WIDTH);
  assert.equal(g.falling.x, Math.floor((COLS - START_WIDTH) / 2));
  assert.equal(g.score, 0);
  assert.equal(g.over, false);
});

test("move clamps at both walls", () => {
  const g = createGame(fixed(0.9));
  for (let i = 0; i < 20; i++) move(g, -1);
  assert.equal(g.falling.x, 0);
  assert.equal(move(g, -1), false);
  for (let i = 0; i < 20; i++) move(g, 1);
  assert.equal(g.falling.x, COLS - g.falling.width);
  assert.equal(move(g, 1), false);
});

test("block falls one row per tick until it lands on the floor", () => {
  const g = createGame(fixed(0.9));
  let event;
  let falls = 0;
  do {
    event = tick(g);
    if (event.type === "fall") falls++;
  } while (event.type === "fall");
  assert.equal(event.type, "landed");
  assert.equal(falls, ROWS - 1);
  assert.equal(g.stack.length, 1);
  assert.equal(g.stack[0].width, START_WIDTH);
});

test("overhang is sheared off against the block below", () => {
  const g = createGame(fixed(0.9)); // width stays 4
  drop(g); // centred at x=3
  move(g, 2); // next block hangs 2 cells past the right edge
  const event = drop(g);
  assert.equal(event.type, "landed");
  assert.equal(event.sheared, 2);
  assert.equal(g.stack[1].width, 2);
  assert.equal(g.stack[1].x, 5);
});

test("missing the stack entirely ends the run", () => {
  const g = createGame(fixed(0.9));
  drop(g); // x=3..6
  for (let i = 0; i < 10; i++) move(g, -1); // x=0..3, overlap of 1... move width first
  // shrink via shear, then miss completely
  drop(g);
  const top = g.stack[g.stack.length - 1];
  // park the next block fully clear of the top block
  while (g.falling.x + g.falling.width > top.x && g.falling.x > 0) move(g, -1);
  if (g.falling.x + g.falling.width > top.x) {
    while (g.falling.x < top.x + top.width) move(g, 1);
  }
  const event = drop(g);
  assert.equal(event.type, "gameover");
  assert.equal(event.reason, "missed");
  assert.equal(g.over, true);
});

test("perfect alignment builds combo and pays the bonus", () => {
  const g = createGame(fixed(0.9)); // width never changes
  drop(g);
  const before = g.score;
  const event = drop(g); // same x, same width: perfect
  assert.equal(event.perfect, true);
  assert.equal(g.combo, 1);
  assert.ok(g.score - before > START_WIDTH * 10);
  const again = drop(g);
  assert.equal(again.perfect, true);
  assert.equal(g.combo, 2);
  assert.equal(g.bestCombo, 2);
});

test("an imperfect landing resets the combo", () => {
  const g = createGame(fixed(0.9));
  drop(g);
  drop(g); // perfect, combo 1
  move(g, 1);
  drop(g); // sheared, not perfect
  assert.equal(g.combo, 0);
});

test("level rises every five landed blocks and ticks get faster", () => {
  const g = createGame(fixed(0.9));
  const startMs = tickMs(g);
  for (let i = 0; i < 5; i++) drop(g);
  assert.equal(g.level, 2);
  assert.ok(tickMs(g) < startMs);
});

test("stacking to the top of the well ends the run", () => {
  const g = createGame(fixed(0.9));
  let event;
  for (let i = 0; i < ROWS; i++) event = drop(g);
  assert.equal(event.type, "gameover");
  assert.equal(event.reason, "topped-out");
  assert.equal(g.stack.length, ROWS);
});

test("landing row rises as the stack grows", () => {
  const g = createGame(fixed(0.9));
  assert.equal(landingRow(g), ROWS - 1);
  drop(g);
  assert.equal(landingRow(g), ROWS - 2);
});

test("nextWidth shrinks, grows, and holds within bounds", () => {
  assert.equal(nextWidth(4, fixed(0.3)), 3); // shrink roll
  assert.equal(nextWidth(2, fixed(0.05)), 3); // mercy grow
  assert.equal(nextWidth(4, fixed(0.05)), 4); // never above start width
  assert.equal(nextWidth(1, fixed(0.3)), 1); // never below 1
  assert.equal(nextWidth(3, fixed(0.9)), 3); // hold
});

test("ticks and drops are no-ops after game over", () => {
  const g = createGame(fixed(0.9));
  for (let i = 0; i < ROWS; i++) drop(g);
  assert.equal(tick(g).type, "idle");
  assert.equal(drop(g).type, "idle");
  assert.equal(move(g, 1), false);
});
