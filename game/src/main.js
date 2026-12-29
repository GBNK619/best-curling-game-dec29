// main.js — match state and rules for Housecall Curling: 8 ends, 8 stones
// per team per end, hammer to the loser of the end, hog-line and
// free-guard rules, the sweep window, and the rival skip's turns.

import { DIFFICULTY, ICE, MATCH, SHEET, SHOTS, TEAMS } from "./config.js";
import {
  anyMoving, crossedHog, distToButton, inHouse, makeStone,
  offSheet, projectStop, speedOf, stepAllStones,
} from "./physics.js";
import { chooseAiShot } from "./ai.js";
import { countingTeam, drawScreen } from "./render.js";
import {
  isMuted, playClack, playRelease, playScore, playSweepTick,
  playWhistle, setMuted,
} from "./audio.js";

const canvas = document.getElementById("rink");
const ctx = canvas.getContext("2d");
document.getElementById("fallback").remove();

const params = new URLSearchParams(location.search);
const demo = params.get("demo");

// Deterministic pebble speckle on the ice.
function makePebble() {
  const pts = [];
  let seed = 1234567;
  const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (let i = 0; i < 420; i++) {
    pts.push({ x: SHEET.left + rnd() * (SHEET.right - SHEET.left), y: SHEET.top + rnd() * (SHEET.bottom - SHEET.top) });
  }
  return pts;
}

const state = {
  phase: "title", // title | aiming | sliding | aiWait | endScore | matchEnd
  end: 1,
  hammer: 0,
  score: [0, 0],
  endScores: [],
  stones: [],
  thrownBy: [0, 0],
  thrownCount: 0,
  turn: 0,
  shot: SHOTS[0],
  curl: 1,
  aim: { x: SHEET.centreX - 40, y: SHEET.teeY },
  power: SHOTS[0].speed,
  powerLabel: "",
  sweeping: false,
  activeStone: null,
  trail: [],
  ghost: null,
  shotStone: null,
  banner: "",
  message: "Click to start",
  difficulty: DIFFICULTY[1],
  difficultyIndex: 1,
  muted: false,
  help: false,
  pebble: makePebble(),
  aiTimer: 0,
  bannerTimer: 0,
  sweepTick: 0,
  snapshot: null, // positions before a throw, for the free-guard rule
  touchedStone: false,
};

function powerName(speed) {
  if (speed < 205) return "GUARD WEIGHT";
  if (speed < 268) return "DRAW WEIGHT";
  if (speed < 330) return "HIT AND ROLL";
  if (speed < 420) return "TAKEOUT WEIGHT";
  return "PEEL WEIGHT";
}

function resetMatch() {
  state.end = 1;
  state.hammer = 0;
  state.score = [0, 0];
  state.endScores = [];
  startEnd();
}

function startEnd() {
  state.stones = [];
  state.thrownBy = [0, 0];
  state.thrownCount = 0;
  state.trail = [];
  state.ghost = null;
  state.shotStone = null;
  state.banner = "";
  // Non-hammer throws first, hammer team keeps the last stone.
  state.turn = 1 - state.hammer;
  nextTurn();
}

function nextTurn() {
  state.activeStone = null;
  state.sweeping = false;
  state.ghost = null;
  if (state.thrownCount >= MATCH.stonesPerTeam * 2) { scoreEnd(); return; }
  if (state.turn === 0) {
    state.phase = "aiming";
    applyShotPreset(state.shot);
    state.message = `Your stone ${state.thrownBy[0] + 1} of 8 — drag and release`;
  } else {
    state.phase = "aiWait";
    state.aiTimer = 0.9;
    state.message = "Rivals are calling the shot…";
  }
  updateShotStone();
}

function applyShotPreset(shot) {
  state.shot = shot;
  state.power = shot.speed;
  state.powerLabel = powerName(shot.speed);
  // Aim shaded against the curl so the stone bends back to the target.
  state.aim = { x: SHEET.centreX - state.curl * 44, y: shot.aimY };
}

function updateShotStone() {
  state.shotStone = countingTeam(state.stones);
}

// Deliver a stone for `team` toward aim point at `speed` with `curl`.
function deliver(team, aimX, aimY, speed, curl) {
  state.snapshot = state.stones.map((s) => ({ s, x: s.x, y: s.y, out: s.out }));
  state.touchedStone = false;
  const stone = makeStone(team, SHEET.centreX, SHEET.hackY);
  const dx = aimX - stone.x, dy = aimY - stone.y;
  const len = Math.hypot(dx, dy) || 1;
  stone.vx = (dx / len) * speed;
  stone.vy = (dy / len) * speed;
  stone.curl = curl;
  stone.moving = true;
  stone.thrown = true;
  state.stones.push(stone);
  state.activeStone = stone;
  state.trail = [{ x: stone.x, y: stone.y, swept: false }];
  state.thrownBy[team]++;
  state.thrownCount++;
  state.phase = "sliding";
  state.message = team === 0 ? "SWEEP WINDOW — hold to sweep!" : "Rivals' stone sliding…";
  playRelease();
}

function finishThrow() {
  const stone = state.activeStone;
  // Stones off the sheet are out, whoever they belong to.
  for (const s of state.stones) if (!s.out && offSheet(s)) s.out = true;
  // Hog line: the delivered stone must fully cross it, unless it hit one.
  if (stone && !stone.out && !crossedHog(stone) && !state.touchedStone) {
    stone.out = true;
    showBanner("HOG LINE — STONE REMOVED");
    playWhistle();
  }
  // Free-guard rule: before the 5th stone of the end, a guard in the
  // free-guard zone may not be removed by the opponents.
  if (state.thrownCount <= MATCH.freeGuardStones && state.snapshot && stone) {
    const removedGuard = state.snapshot.find(({ s, x, y, out }) =>
      !out && s !== stone && s.team !== stone.team && s.out
      && y > SHEET.teeY + SHEET.houseR && y < SHEET.hogY);
    if (removedGuard) {
      for (const snap of state.snapshot) { snap.s.x = snap.x; snap.s.y = snap.y; snap.s.out = snap.out; }
      stone.out = true;
      showBanner("FREE GUARD — RESTORED, SHOOTER OUT");
      playWhistle();
    }
  }
  updateShotStone();
  state.turn = 1 - state.turn;
  // If a team has no stones left the other finishes the end (hammer math
  // keeps this from happening in normal alternating play).
  if (state.thrownBy[state.turn] >= MATCH.stonesPerTeam) state.turn = 1 - state.turn;
  nextTurn();
}

function scoreEnd() {
  const best = countingTeam(state.stones);
  let points = [0, 0];
  if (best) {
    const rivalBest = Math.min(
      ...state.stones.filter((s) => !s.out && s.team !== best.team && inHouse(s)).map(distToButton),
      Infinity,
    );
    const count = state.stones.filter(
      (s) => !s.out && s.team === best.team && inHouse(s) && distToButton(s) < rivalBest,
    ).length;
    points[best.team] = count;
    state.score[best.team] += count;
    // Hammer passes to the team that lost the end.
    state.hammer = 1 - best.team;
    showBanner(best.team === 0 ? `YOU SCORE ${count}` : `RIVALS SCORE ${count}`);
    playScore(best.team === 0);
  } else {
    showBanner("BLANK END — HAMMER STAYS");
    playScore(false);
  }
  state.endScores.push(points);
  state.phase = "endScore";
  state.bannerTimer = 2.6;
  state.message = `End ${state.end} done`;
}

function showBanner(str) {
  state.banner = str;
  state.bannerTimer = 2.2;
}

// ------------------------------------------------------------------- loop
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  update(dt);
  drawScreen(ctx, state, now / 1000);
  requestAnimationFrame(frame);
}

function update(dt) {
  if (state.bannerTimer > 0) {
    state.bannerTimer -= dt;
    if (state.bannerTimer <= 0 && state.phase !== "endScore") state.banner = "";
  }
  if (state.phase === "aiWait") {
    state.aiTimer -= dt;
    if (state.aiTimer <= 0) {
      const call = chooseAiShot(state, state.difficulty);
      state.shot = call.shot;
      state.power = call.speed;
      state.powerLabel = powerName(call.speed);
      deliver(1, call.aimX, call.aimY, call.speed, call.curl);
    }
    return;
  }
  if (state.phase === "endScore") {
    if (state.bannerTimer <= 0) {
      state.banner = "";
      if (state.end >= MATCH.ends) {
        state.phase = "matchEnd";
        state.message = "Match over — R for a rematch";
      } else {
        state.end++;
        startEnd();
      }
    }
    return;
  }
  if (state.phase === "aiming") {
    const probe = makeStone(0, SHEET.centreX, SHEET.hackY);
    const dx = state.aim.x - probe.x, dy = state.aim.y - probe.y;
    const len = Math.hypot(dx, dy) || 1;
    probe.vx = (dx / len) * state.power;
    probe.vy = (dy / len) * state.power;
    probe.curl = state.curl;
    probe.moving = true;
    state.ghost = projectStop(probe, state.stones, false);
    return;
  }
  if (state.phase !== "sliding") return;

  const sub = 3;
  let hardest = 0;
  for (let i = 0; i < sub; i++) {
    hardest = Math.max(hardest, stepAllStones(state.stones, dt / sub, state.activeStone, state.sweeping));
  }
  if (hardest > 26) { playClack(hardest); state.touchedStone = true; }
  const active = state.activeStone;
  if (active && !active.out) {
    const lastPt = state.trail[state.trail.length - 1];
    if (!lastPt || Math.hypot(active.x - lastPt.x, active.y - lastPt.y) > 9) {
      state.trail.push({ x: active.x, y: active.y, swept: state.sweeping });
    }
    state.ghost = projectStop(active, state.stones, state.sweeping);
    if (state.sweeping) {
      state.sweepTick -= dt;
      if (state.sweepTick <= 0) { playSweepTick(); state.sweepTick = 0.16; }
    }
  }
  if (!anyMoving(state.stones)) finishThrow();
}

// ------------------------------------------------------------------ input
function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (canvas.width / rect.width),
    y: (event.clientY - rect.top) * (canvas.height / rect.height),
  };
}

let dragging = false;
let dragStart = null;

canvas.addEventListener("pointerdown", (event) => {
  const pos = canvasPos(event);
  if (state.phase === "title") { resetMatch(); return; }
  if (state.phase === "matchEnd") { resetMatch(); return; }
  if (state.phase === "sliding" && state.activeStone && state.activeStone.team === 0) {
    state.sweeping = true;
    return;
  }
  if (state.phase !== "aiming") return;
  // Shot chips on the right rail are clickable too.
  if (pos.x > 944) {
    const idx = Math.floor((pos.y - 72) / 64);
    if (idx >= 0 && idx < SHOTS.length && pos.y < 72 + SHOTS.length * 64) applyShotPreset(SHOTS[idx]);
    return;
  }
  dragging = true;
  dragStart = pos;
  state.aim = { x: pos.x, y: Math.min(pos.y, SHEET.hackY - 60) };
});

canvas.addEventListener("pointermove", (event) => {
  if (!dragging || state.phase !== "aiming") return;
  const pos = canvasPos(event);
  state.aim = { x: pos.x, y: Math.min(pos.y, SHEET.hackY - 60) };
  // Drag length from the hack sets the weight: farther aim, heavier stone,
  // unless the player nudged power with the arrow keys after choosing.
  const dist = Math.hypot(pos.x - SHEET.centreX, SHEET.hackY - pos.y);
  state.power = Math.max(ICE.minSpeed, Math.min(ICE.maxSpeed, 150 + dist * 0.34));
  state.powerLabel = powerName(state.power);
});

function endPointer() {
  if (state.sweeping) state.sweeping = false;
  if (!dragging) return;
  dragging = false;
  if (state.phase === "aiming") {
    deliver(0, state.aim.x, state.aim.y, state.power, state.curl);
  }
}
canvas.addEventListener("pointerup", endPointer);
canvas.addEventListener("pointerleave", endPointer);

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (key === " " ) event.preventDefault();
  if (state.phase === "title" && (key === "enter" || key === " ")) { resetMatch(); return; }
  if (key === "r") { resetMatch(); return; }
  if (key === "m") { state.muted = !state.muted; setMuted(state.muted); return; }
  if (key === "h") { state.help = !state.help; return; }
  if (key === "d") {
    state.difficultyIndex = (state.difficultyIndex + 1) % DIFFICULTY.length;
    state.difficulty = DIFFICULTY[state.difficultyIndex];
    state.message = `Rivals level: ${state.difficulty.label}`;
    return;
  }
  const shot = SHOTS.find((s) => s.key === key);
  if (shot && state.phase === "aiming") { applyShotPreset(shot); return; }
  if (key === "q") state.curl = -1;
  if (key === "e") state.curl = 1;
  if (state.phase === "aiming") {
    if (key === "arrowleft") state.aim.x -= 8;
    if (key === "arrowright") state.aim.x += 8;
    if (key === "arrowup") state.power = Math.min(ICE.maxSpeed, state.power + 8);
    if (key === "arrowdown") state.power = Math.max(ICE.minSpeed, state.power - 8);
    state.powerLabel = powerName(state.power);
    if (key === " " || key === "enter") deliver(0, state.aim.x, state.aim.y, state.power, state.curl);
  } else if (state.phase === "sliding" && key === " ") {
    if (state.activeStone && state.activeStone.team === 0) state.sweeping = true;
  }
});
window.addEventListener("keyup", (event) => {
  if (event.key === " ") state.sweeping = false;
});

// ------------------------------------------------------------- demo seeds
// ?demo=cover|aim|score|title seeds a real mid-match position so the
// screenshots are honest renders of the game in progress.
function placeStone(team, x, y, spin = 0) {
  const s = makeStone(team, x, y);
  s.thrown = true;
  s.spin = spin;
  state.stones.push(s);
  state.thrownBy[team]++;
  state.thrownCount++;
  return s;
}

function seedDemo(kind) {
  state.end = 5;
  state.score = [4, 3];
  state.endScores = [[2, 0], [0, 1], [1, 0], [1, 2]];
  state.hammer = 0;
  state.difficulty = DIFFICULTY[1];
  state.shot = SHOTS[0];
  state.curl = 1;
  // A lived-in house: both colours counting, guards out front.
  placeStone(1, SHEET.centreX + 26, SHEET.teeY - 18, 0.7);   // rivals shot stone
  placeStone(0, SHEET.centreX - 58, SHEET.teeY + 34, 2.1);   // you, second
  placeStone(0, SHEET.centreX + 84, SHEET.teeY + 62, 4.0);
  placeStone(1, SHEET.centreX - 104, SHEET.teeY - 44, 1.2);
  placeStone(0, SHEET.centreX - 30, 392, 5.3);               // your guard
  placeStone(1, SHEET.centreX + 66, 430, 3.4);               // rivals guard
  updateShotStone();

  if (kind === "cover") {
    // Your draw is mid-slide inside the sweep window, trail glowing,
    // ghost ring on the button: the whole game in one frame.
    state.turn = 0;
    const stone = placeStone(0, SHEET.centreX - 96, 470, 1.9);
    stone.vx = 34; stone.vy = -196; stone.curl = 1; stone.moving = true;
    state.activeStone = stone;
    state.phase = "sliding";
    state.sweeping = true;
    state.power = 252; state.powerLabel = "DRAW WEIGHT";
    state.message = "SWEEP WINDOW — hold to sweep!";
    state.trail = [];
    for (let i = 0; i <= 22; i++) {
      const f = i / 22;
      state.trail.push({
        x: SHEET.centreX - 6 - Math.sin(f * 2.4) * 52 - f * 38,
        y: SHEET.hackY - f * (SHEET.hackY - 470),
        swept: f > 0.42,
      });
    }
    state.ghost = projectStop(stone, state.stones, true);
  } else if (kind === "aim") {
    state.turn = 0;
    state.phase = "aiming";
    state.shot = SHOTS[2];
    state.power = 392; state.powerLabel = "TAKEOUT WEIGHT";
    state.aim = { x: SHEET.centreX + 26, y: SHEET.teeY - 18 };
    state.message = "Takeout called — drag and release";
  } else if (kind === "score") {
    state.phase = "endScore";
    state.banner = "YOU SCORE 2";
    state.bannerTimer = 999;
    state.score = [6, 3];
    state.message = "End 5 done";
  } else {
    state.phase = "title";
    state.message = "Click to start";
  }
}

if (demo) seedDemo(demo);
else {
  // Title over a dressed house, so the first screen already looks like curling.
  seedDemo("title");
}

// Small handle for automated checks: state is read-only by convention.
window.__housecall = { state, deliver, resetMatch, speedOf };

requestAnimationFrame(frame);
