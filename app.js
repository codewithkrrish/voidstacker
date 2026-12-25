import { COLS, ROWS, createGame, move, tick, drop, landingRow, tickMs } from "./logic.js";

const canvas = document.getElementById("well");
const ctx = canvas.getContext("2d");
const CELL = canvas.width / COLS;
const PALETTE = ["#ff6b4a", "#f2c14e", "#4ecdc4", "#e8ecf3", "#ff8fab", "#9bc53d"];

const els = {
  score: document.getElementById("score"),
  best: document.getElementById("best"),
  level: document.getElementById("level"),
  combo: document.getElementById("combo"),
  overlay: document.getElementById("overlay"),
  overlayTitle: document.getElementById("overlay-title"),
  overlaySub: document.getElementById("overlay-sub"),
  startBtn: document.getElementById("start-btn"),
  toast: document.getElementById("toast"),
  pauseBtn: document.getElementById("pause-btn"),
  soundBtn: document.getElementById("sound-btn"),
};

let game = createGame();
let state = "ready"; // ready | playing | paused | over
let timer = null;
let soundOn = true;
let audio = null;
let best = Number(localStorage.getItem("voidstacker-best") || 0);
els.best.textContent = best;

function beep(freq, ms = 70, type = "sine", gain = 0.05) {
  if (!soundOn) return;
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    const osc = audio.createOscillator();
    const amp = audio.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain, audio.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + ms / 1000);
    osc.connect(amp).connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + ms / 1000);
  } catch {
    // No audio available (old browser / blocked) — the game still works.
  }
}

function drawBlock(x, row, width, colour, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = colour;
  const px = x * CELL;
  const py = row * CELL;
  const w = width * CELL;
  ctx.beginPath();
  ctx.roundRect(px + 2, py + 3, w - 4, CELL - 6, 6);
  ctx.fill();
  // Cell seams, so width reads at a glance.
  ctx.strokeStyle = "rgba(11,14,19,0.45)";
  ctx.lineWidth = 2;
  for (let i = 1; i < width; i++) {
    ctx.beginPath();
    ctx.moveTo(px + i * CELL, py + 6);
    ctx.lineTo(px + i * CELL, py + CELL - 6);
    ctx.stroke();
  }
  ctx.restore();
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Well grid, faint.
  ctx.strokeStyle = "rgba(35,43,58,0.55)";
  ctx.lineWidth = 1;
  for (let c = 1; c < COLS; c++) {
    ctx.beginPath();
    ctx.moveTo(c * CELL, 0);
    ctx.lineTo(c * CELL, canvas.height);
    ctx.stroke();
  }

  // The line: stack to the top row and the run ends.
  ctx.strokeStyle = "#ff6b4a";
  ctx.setLineDash([8, 6]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, CELL);
  ctx.lineTo(canvas.width, CELL);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "#ff6b4a";
  ctx.font = "700 11px system-ui, sans-serif";
  ctx.fillText("THE LINE", 8, CELL - 6);

  game.stack.forEach((block, i) => {
    drawBlock(block.x, ROWS - 1 - i, block.width, PALETTE[i % PALETTE.length]);
  });

  if (game.falling && state !== "over") {
    const f = game.falling;
    // Ghost showing where it will land.
    drawBlock(f.x, landingRow(game), f.width, "#e8ecf3", 0.14);
    drawBlock(f.x, f.y, f.width, PALETTE[game.stack.length % PALETTE.length]);
  }
}

function syncHud() {
  els.score.textContent = game.score;
  els.level.textContent = game.level;
  els.combo.textContent = game.combo > 0 ? `x${game.combo}` : "—";
  if (game.score > best) {
    best = game.score;
    els.best.textContent = best;
    localStorage.setItem("voidstacker-best", String(best));
  }
}

function toast(text) {
  els.toast.textContent = text;
  els.toast.classList.remove("show");
  void els.toast.offsetWidth; // restart the animation
  els.toast.classList.add("show");
}

function schedule() {
  clearTimeout(timer);
  if (state !== "playing") return;
  timer = setTimeout(step, tickMs(game));
}

function handleEvent(event) {
  if (event.type === "landed") {
    if (event.perfect) {
      toast(`Perfect x${event.combo}  +${event.gained}`);
      beep(660 + event.combo * 60, 110, "triangle", 0.07);
    } else if (event.sheared > 0) {
      toast(`Sheared ${event.sheared}`);
      beep(180, 90, "sawtooth", 0.035);
    } else {
      beep(320, 60);
    }
  } else if (event.type === "gameover") {
    endRun(event.reason);
  }
  syncHud();
  draw();
}

function step() {
  if (state !== "playing") return;
  handleEvent(tick(game));
  schedule();
}

function endRun(reason) {
  state = "over";
  clearTimeout(timer);
  beep(120, 320, "sawtooth", 0.05);
  els.overlayTitle.textContent = reason === "missed" ? "Clean miss." : "You crossed the line.";
  els.overlaySub.textContent =
    `Score ${game.score} · ${game.landed} blocks stacked · best combo x${game.bestCombo}` +
    (game.score >= best && game.score > 0 ? " · new best!" : "");
  els.startBtn.textContent = "Stack again";
  els.overlay.hidden = false;
  draw();
}

function start() {
  game = createGame();
  state = "playing";
  els.overlay.hidden = true;
  els.pauseBtn.textContent = "Pause";
  syncHud();
  draw();
  schedule();
}

function togglePause() {
  if (state === "playing") {
    state = "paused";
    clearTimeout(timer);
    els.pauseBtn.textContent = "Resume";
    els.overlayTitle.textContent = "Paused";
    els.overlaySub.textContent = "The well waits for no one. Well, except now.";
    els.startBtn.textContent = "Resume";
    els.overlay.hidden = false;
  } else if (state === "paused") {
    state = "playing";
    els.pauseBtn.textContent = "Pause";
    els.overlay.hidden = true;
    schedule();
  }
}

els.startBtn.addEventListener("click", () => {
  if (state === "paused") togglePause();
  else start();
});
els.pauseBtn.addEventListener("click", togglePause);
els.soundBtn.addEventListener("click", () => {
  soundOn = !soundOn;
  els.soundBtn.textContent = soundOn ? "Sound on" : "Sound off";
  els.soundBtn.setAttribute("aria-pressed", String(soundOn));
});
document.getElementById("left-btn").addEventListener("click", () => nudge(-1));
document.getElementById("right-btn").addEventListener("click", () => nudge(1));
document.getElementById("drop-btn").addEventListener("click", hardDrop);

function nudge(dir) {
  if (state !== "playing") return;
  if (move(game, dir)) beep(440, 30, "sine", 0.02);
  draw();
}

function hardDrop() {
  if (state !== "playing") return;
  handleEvent(drop(game));
  schedule();
}

window.addEventListener("keydown", (e) => {
  if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
    e.preventDefault();
    nudge(-1);
  } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
    e.preventDefault();
    nudge(1);
  } else if (e.key === " " || e.key === "ArrowDown") {
    e.preventDefault();
    if (state === "ready" || state === "over") start();
    else hardDrop();
  } else if (e.key === "p" || e.key === "P") {
    togglePause();
  }
});

// Touch: tap a side to slide that way, swipe down to drop.
let touchStart = null;
canvas.addEventListener("pointerdown", (e) => {
  touchStart = { x: e.clientX, y: e.clientY };
});
canvas.addEventListener("pointerup", (e) => {
  if (!touchStart || state !== "playing") return;
  const dx = e.clientX - touchStart.x;
  const dy = e.clientY - touchStart.y;
  touchStart = null;
  if (dy > 48 && dy > Math.abs(dx)) {
    hardDrop();
    return;
  }
  const rect = canvas.getBoundingClientRect();
  nudge(e.clientX - rect.left < rect.width / 2 ? -1 : 1);
});

syncHud();
draw();
