// Pure game logic for voidstacker. No DOM in here on purpose, so the
// rules can be unit tested with plain `node --test`.
//
// The board is a grid COLS wide and ROWS tall. A block (a horizontal bar
// of cells) spawns at the top and falls one row per tick. The player
// slides it left/right while it falls. When it lands on the stack (or the
// floor), whatever hangs over the edge of the block below is sheared off.
// Shear everything and the run ends. Stack up to the line and it also ends
// — that is the whole tension of the game.

export const COLS = 10;
export const ROWS = 16;
export const START_WIDTH = 4;
export const PERFECT_BONUS = 25;
export const CELL_POINTS = 10;
// Every this many landed blocks, the fall speed steps up.
export const BLOCKS_PER_LEVEL = 5;

const MIN_WIDTH = 1;

/** Deterministic-ish width picker; rng is injectable for tests. */
export function nextWidth(currentWidth, rng = Math.random) {
  // Widths mostly shrink as you climb, with the odd wider block as mercy.
  const roll = rng();
  if (roll < 0.15) return Math.min(START_WIDTH, currentWidth + 1);
  if (roll < 0.55 && currentWidth > MIN_WIDTH) return currentWidth - 1;
  return currentWidth;
}

export function createGame(rng = Math.random) {
  const game = {
    stack: [], // landed blocks, bottom first: {x, width}
    falling: null, // {x, width, y} y = row from top, 0-based
    score: 0,
    combo: 0,
    bestCombo: 0,
    level: 1,
    landed: 0,
    over: false,
    overReason: null,
    rng,
  };
  spawn(game);
  return game;
}

function spawn(game) {
  const width =
    game.landed === 0
      ? START_WIDTH
      : nextWidth(game.stack[game.stack.length - 1].width, game.rng);
  game.falling = {
    width,
    x: Math.floor((COLS - width) / 2),
    y: 0,
  };
}

/** Row index (from top) where the falling block will come to rest. */
export function landingRow(game) {
  return ROWS - 1 - game.stack.length;
}

/** Slide the falling block; clamped to the well walls. Returns true if it moved. */
export function move(game, dir) {
  if (game.over || !game.falling) return false;
  const next = Math.min(
    COLS - game.falling.width,
    Math.max(0, game.falling.x + dir),
  );
  const moved = next !== game.falling.x;
  game.falling.x = next;
  return moved;
}

/**
 * Advance one tick: the block falls a row, or lands if it reached the
 * stack. Returns an event object describing what happened so the UI can
 * play sounds / flash messages without re-deriving the rules.
 */
export function tick(game) {
  if (game.over || !game.falling) return { type: "idle" };
  if (game.falling.y < landingRow(game)) {
    game.falling.y += 1;
    return { type: "fall" };
  }
  return land(game);
}

/** Hard drop: fall straight to the landing row and land. */
export function drop(game) {
  if (game.over || !game.falling) return { type: "idle" };
  game.falling.y = landingRow(game);
  return land(game);
}

function land(game) {
  const block = game.falling;
  const below = game.stack[game.stack.length - 1];

  let keptX = block.x;
  let keptWidth = block.width;
  let perfect = false;

  if (below) {
    const overlapStart = Math.max(block.x, below.x);
    const overlapEnd = Math.min(block.x + block.width, below.x + below.width);
    keptWidth = overlapEnd - overlapStart;
    keptX = overlapStart;
    perfect = block.x === below.x && block.width === below.width;
    if (keptWidth <= 0) {
      game.over = true;
      game.overReason = "missed";
      game.falling = null;
      return { type: "gameover", reason: "missed" };
    }
  }

  const sheared = block.width - keptWidth;
  game.stack.push({ x: keptX, width: keptWidth });
  game.landed += 1;

  if (perfect) {
    game.combo += 1;
    game.bestCombo = Math.max(game.bestCombo, game.combo);
  } else {
    game.combo = 0;
  }

  const gained =
    keptWidth * CELL_POINTS +
    (perfect ? PERFECT_BONUS * game.combo : 0);
  game.score += gained;
  game.level = 1 + Math.floor(game.landed / BLOCKS_PER_LEVEL);

  if (game.stack.length >= ROWS) {
    game.over = true;
    game.overReason = "topped-out";
    game.falling = null;
    return { type: "gameover", reason: "topped-out", gained, perfect };
  }

  spawn(game);
  return { type: "landed", gained, perfect, sheared, combo: game.combo };
}

/** Milliseconds between fall ticks at the current level. */
export function tickMs(game) {
  // 520ms at level 1, shaving 45ms per level, never below 110ms.
  return Math.max(110, 520 - (game.level - 1) * 45);
}
