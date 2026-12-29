// render.js — draws the whole screen on one canvas: navy rails with the
// end / hammer / score in giant type, the ice sheet from above with the
// house, both teams' stones, the glowing sweep trail and ghost ring.

import { COLOURS, MATCH, SHEET, SHOTS, TEAMS, VIEW } from "./config.js";
import { distToButton, inHouse } from "./physics.js";

const FONT = '"Arial Narrow", Arial, Helvetica, sans-serif';

function text(ctx, str, x, y, size, colour, align = "left", weight = 800) {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(str, x, y);
}

// Rail message, wrapped to two short lines so it never leaves the rail.
function wrapMessage(ctx, message) {
  const words = message.split(" ");
  const lines = [""];
  for (const word of words) {
    const trial = lines[lines.length - 1] ? `${lines[lines.length - 1]} ${word}` : word;
    if (trial.length > 24 && lines.length < 2) lines.push(word);
    else lines[lines.length - 1] = trial;
  }
  lines.forEach((line, i) => text(ctx, line, 28, 730 + i * 28, 21, COLOURS.gold, "left", 700));
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawScreen(ctx, state, t) {
  ctx.fillStyle = COLOURS.navyDeep;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  drawLeftRail(ctx, state, t);
  drawSheet(ctx, state, t);
  drawRightRail(ctx, state, t);
  if (state.phase === "title") drawTitle(ctx, state, t);
  if (state.phase === "matchEnd") drawMatchEnd(ctx, state);
  if (state.help) drawHelp(ctx);
}

// ------------------------------------------------------------------ rails
function drawLeftRail(ctx, state, t) {
  ctx.fillStyle = COLOURS.navy;
  ctx.fillRect(0, 0, 336, VIEW.h);
  ctx.fillStyle = COLOURS.sweep;
  ctx.fillRect(336, 0, 4, VIEW.h);

  text(ctx, "HOUSECALL", 28, 52, 46, COLOURS.paper);
  text(ctx, "CURLING", 28, 100, 46, COLOURS.sweep);
  text(ctx, "SWEEP WINDOW EDITION", 30, 140, 19, COLOURS.muted, "left", 700);

  // END, giant.
  text(ctx, "END", 28, 196, 26, COLOURS.muted);
  text(ctx, `${Math.min(state.end, MATCH.ends)} / ${MATCH.ends}`, 28, 248, 76, COLOURS.paper);

  // HAMMER: who throws last this end.
  const hammerTeam = TEAMS[state.hammer];
  text(ctx, "HAMMER (LAST STONE)", 28, 318, 22, COLOURS.muted);
  ctx.fillStyle = hammerTeam.stone;
  roundRect(ctx, 28, 338, 280, 58, 10); ctx.fill();
  text(ctx, hammerTeam.id === 0 ? "🔨 YOU" : "🔨 RIVALS", 168, 368, 36, hammerTeam.id === 0 ? "#fff" : COLOURS.ink, "center");

  // SCORE, giant.
  text(ctx, "SCORE", 28, 440, 26, COLOURS.muted);
  text(ctx, `${state.score[0]} – ${state.score[1]}`, 28, 502, 92, COLOURS.paper);
  ctx.fillStyle = TEAMS[0].stone; ctx.beginPath(); ctx.arc(52, 556, 15, 0, 7); ctx.fill();
  text(ctx, "YOU", 76, 557, 26, COLOURS.paper);
  ctx.fillStyle = TEAMS[1].stone; ctx.beginPath(); ctx.arc(196, 556, 15, 0, 7); ctx.fill();
  text(ctx, "RIVALS", 220, 557, 26, COLOURS.paper);

  // Stones left this end, as pips.
  text(ctx, "STONES LEFT", 28, 606, 22, COLOURS.muted);
  for (let team = 0; team < 2; team++) {
    for (let i = 0; i < MATCH.stonesPerTeam; i++) {
      const used = state.thrownBy[team] > i;
      ctx.fillStyle = used ? "#33517a" : TEAMS[team].stone;
      ctx.beginPath();
      ctx.arc(44 + i * 34, 640 + team * 38, 13, 0, 7);
      ctx.fill();
    }
  }
  wrapMessage(ctx, state.message || "");
  void t;
}

function drawRightRail(ctx, state, t) {
  ctx.fillStyle = COLOURS.navy;
  ctx.fillRect(944, 0, 336, VIEW.h);
  ctx.fillStyle = COLOURS.sweep;
  ctx.fillRect(940, 0, 4, VIEW.h);
  const x = 972;

  text(ctx, "SHOT TYPE", x, 48, 24, COLOURS.muted);
  SHOTS.forEach((shot, i) => {
    const y = 72 + i * 64;
    const active = state.shot.id === shot.id;
    ctx.fillStyle = active ? COLOURS.sweep : "#123058";
    roundRect(ctx, x, y, 280, 54, 10); ctx.fill();
    text(ctx, `${shot.key}  ${shot.label}`, x + 14, y + 27, 26, active ? COLOURS.ink : COLOURS.paper);
    text(ctx, shot.blurb, x + 266, y + 28, 15, active ? COLOURS.ink : COLOURS.muted, "right", 600);
  });

  text(ctx, "CURL  (Q / E)", x, 356, 24, COLOURS.muted);
  ctx.fillStyle = "#123058"; roundRect(ctx, x, 378, 280, 54, 10); ctx.fill();
  text(ctx, state.curl < 0 ? "⟲  TURNS LEFT" : "⟳  TURNS RIGHT", x + 140, 406, 28, COLOURS.paper, "center");

  // Power meter: the weight of the delivery being aimed.
  text(ctx, "WEIGHT", x, 468, 24, COLOURS.muted);
  ctx.fillStyle = "#123058"; roundRect(ctx, x, 490, 280, 30, 8); ctx.fill();
  const share = Math.max(0, Math.min(1, (state.power - 150) / 320));
  ctx.fillStyle = share > 0.78 ? COLOURS.hog : share > 0.5 ? COLOURS.gold : COLOURS.sweep;
  if (share > 0) { roundRect(ctx, x, 490, 280 * share, 30, 8); ctx.fill(); }
  text(ctx, state.powerLabel || "", x, 542, 22, COLOURS.paper, "left", 700);

  // Sweep window panel: the differentiator, always on screen.
  const sweeping = state.phase === "sliding" && state.sweeping;
  ctx.fillStyle = sweeping ? COLOURS.sweep : "#123058";
  roundRect(ctx, x, 572, 280, 92, 12); ctx.fill();
  text(ctx, "SWEEP WINDOW", x + 140, 600, 30, sweeping ? COLOURS.ink : COLOURS.sweep, "center");
  text(ctx, sweeping ? "SWEEPING! LINE HOLDS" : "hold mouse / SPACE", x + 140, 636, 21, sweeping ? COLOURS.ink : COLOURS.muted, "center", 700);

  text(ctx, `RIVALS: ${state.difficulty.label}  (D)`, x, 700, 22, COLOURS.muted);
  text(ctx, state.muted ? "SOUND OFF (M)" : "SOUND ON (M)   HELP (H)", x, 734, 22, COLOURS.muted);
  text(ctx, "drag = aim · release = throw", x, 766, 19, COLOURS.muted, "left", 600);
  void t;
}

// ------------------------------------------------------------------ sheet
function drawSheet(ctx, state, t) {
  const { left, right, top, bottom, centreX, teeY, hogY, backY, houseR } = SHEET;
  // Ice with a soft sheen and pebbled speckle (precomputed in state).
  const grad = ctx.createLinearGradient(left, top, right, bottom);
  grad.addColorStop(0, "#eef7ff");
  grad.addColorStop(0.55, COLOURS.ice);
  grad.addColorStop(1, "#cfe6f8");
  ctx.fillStyle = grad;
  ctx.fillRect(left, top, right - left, bottom - top);
  ctx.fillStyle = "rgba(120,170,220,0.20)";
  for (const p of state.pebble) ctx.fillRect(p.x, p.y, 3, 3);
  ctx.strokeStyle = COLOURS.iceEdge;
  ctx.lineWidth = 4;
  ctx.strokeRect(left, top, right - left, bottom - top);

  // House rings: 12ft blue, 8ft white, 4ft red, button white.
  const ring = (r, colour) => { ctx.fillStyle = colour; ctx.beginPath(); ctx.arc(centreX, teeY, r, 0, 7); ctx.fill(); };
  ring(houseR, COLOURS.ringBlue);
  ring(houseR * 0.66, "#ffffff");
  ring(houseR * 0.33, COLOURS.ringRed);
  ring(20, "#ffffff");
  ctx.strokeStyle = "rgba(11,31,58,0.35)";
  ctx.lineWidth = 2;
  for (const r of [houseR, houseR * 0.66, houseR * 0.33, 20]) {
    ctx.beginPath(); ctx.arc(centreX, teeY, r, 0, 7); ctx.stroke();
  }

  // Lines: centre, tee, back, hog (thick red), hack marks.
  ctx.strokeStyle = COLOURS.line; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(centreX, top); ctx.lineTo(centreX, bottom); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(left, teeY); ctx.lineTo(right, teeY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(left, backY); ctx.lineTo(right, backY); ctx.stroke();
  ctx.fillStyle = COLOURS.hog;
  ctx.fillRect(left, hogY - 6, right - left, 12);
  text(ctx, "HOG LINE", right - 10, hogY - 24, 20, COLOURS.hog, "right");
  text(ctx, "FREE GUARD ZONE", centreX, 452, 19, "rgba(43,108,176,0.75)", "center", 700);
  ctx.fillStyle = COLOURS.ink;
  ctx.fillRect(centreX - 34, SHEET.hackY + 22, 68, 8);

  drawTrail(ctx, state);
  if (state.phase === "aiming") drawAim(ctx, state, t);
  if (state.ghost && (state.phase === "sliding" || state.phase === "aiming")) drawGhost(ctx, state, t);
  for (const s of state.stones) if (!s.out) drawStone(ctx, s, state);
  if (state.phase === "sliding" && state.sweeping && state.activeStone) drawBrush(ctx, state.activeStone, t);
  if (state.banner) drawBanner(ctx, state.banner);
}

function drawStone(ctx, s, state) {
  const team = TEAMS[s.team];
  ctx.fillStyle = "rgba(11,31,58,0.28)";
  ctx.beginPath(); ctx.ellipse(s.x + 3, s.y + 5, SHEET.stoneR, SHEET.stoneR * 0.82, 0, 0, 7); ctx.fill();
  const grad = ctx.createRadialGradient(s.x - 6, s.y - 7, 3, s.x, s.y, SHEET.stoneR + 2);
  grad.addColorStop(0, "#ffffff");
  grad.addColorStop(0.45, "#d7dee8");
  grad.addColorStop(1, "#8d99ab");
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(s.x, s.y, SHEET.stoneR, 0, 7); ctx.fill();
  ctx.strokeStyle = "rgba(11,31,58,0.45)"; ctx.lineWidth = 2; ctx.stroke();
  // Coloured handle cap, rotated by the stone's spin.
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.spin);
  ctx.fillStyle = team.stone;
  ctx.beginPath(); ctx.arc(0, 0, 10.5, 0, 7); ctx.fill();
  ctx.strokeStyle = team.dark; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = team.dark;
  roundRect(ctx, -9, -3.5, 18, 7, 3.5); ctx.fill();
  ctx.restore();
  // Shot stone gets a pulsing halo so counting is readable at a glance.
  if (state.shotStone === s) {
    ctx.strokeStyle = COLOURS.sweep; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(s.x, s.y, SHEET.stoneR + 6, 0, 7); ctx.stroke();
  }
}

// The brush trail: a glowing ribbon behind the delivered stone, wider and
// brighter while sweeping — the visible proof the line is being held.
function drawTrail(ctx, state) {
  const trail = state.trail;
  if (!trail || trail.length < 2) return;
  for (let i = 1; i < trail.length; i++) {
    const a = trail[i - 1], b = trail[i];
    const fade = i / trail.length;
    ctx.strokeStyle = b.swept
      ? `rgba(34,211,238,${0.25 + fade * 0.65})`
      : `rgba(120,170,220,${fade * 0.35})`;
    ctx.lineWidth = b.swept ? 15 : 7;
    ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  // Brush strokes across the ribbon where the sweepers worked.
  ctx.strokeStyle = "rgba(255,255,255,0.85)";
  ctx.lineWidth = 3;
  for (let i = 2; i < trail.length; i += 3) {
    const p = trail[i];
    if (!p.swept) continue;
    ctx.beginPath();
    ctx.moveTo(p.x - 13, p.y + 7);
    ctx.lineTo(p.x + 13, p.y - 7);
    ctx.stroke();
  }
}

function drawBrush(ctx, s, t) {
  const wobble = Math.sin(t * 26) * 9;
  const bx = s.x + wobble, by = s.y - SHEET.stoneR - 16;
  ctx.strokeStyle = "#7a4a21"; ctx.lineWidth = 6; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(bx + 34, by - 52); ctx.lineTo(bx, by); ctx.stroke();
  ctx.fillStyle = COLOURS.sweep;
  roundRect(ctx, bx - 24, by - 7, 48, 14, 6); ctx.fill();
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3;
  for (let i = -18; i <= 18; i += 9) {
    ctx.beginPath(); ctx.moveTo(bx + i, by + 7); ctx.lineTo(bx + i - 4, by + 16); ctx.stroke();
  }
}

function drawAim(ctx, state, t) {
  const from = { x: SHEET.centreX, y: SHEET.hackY };
  ctx.strokeStyle = "rgba(11,31,58,0.55)";
  ctx.lineWidth = 4;
  ctx.setLineDash([12, 10]);
  ctx.lineDashOffset = -t * 60;
  ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(state.aim.x, state.aim.y); ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = COLOURS.hog; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(state.aim.x, state.aim.y, 16, 0, 7); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(state.aim.x - 24, state.aim.y); ctx.lineTo(state.aim.x + 24, state.aim.y);
  ctx.moveTo(state.aim.x, state.aim.y - 24); ctx.lineTo(state.aim.x, state.aim.y + 24);
  ctx.stroke();
}

function drawGhost(ctx, state, t) {
  const g = state.ghost;
  ctx.strokeStyle = "rgba(34,211,238,0.55)";
  ctx.lineWidth = 5;
  ctx.setLineDash([4, 9]);
  ctx.beginPath();
  g.path.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.stroke();
  ctx.setLineDash([]);
  const pulse = SHEET.stoneR + 3 + Math.sin(t * 6) * 2.5;
  ctx.strokeStyle = COLOURS.sweep; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(g.x, g.y, pulse, 0, 7); ctx.stroke();
  ctx.fillStyle = "rgba(6,22,48,0.85)";
  roundRect(ctx, g.x - 82, g.y - pulse - 32, 164, 26, 8); ctx.fill();
  text(ctx, "PROJECTED STOP", g.x, g.y - pulse - 18, 18, COLOURS.sweep, "center");
}

function drawBanner(ctx, banner) {
  ctx.fillStyle = "rgba(6,22,48,0.88)";
  roundRect(ctx, SHEET.left + 34, 392, SHEET.right - SHEET.left - 68, 92, 14); ctx.fill();
  ctx.strokeStyle = COLOURS.sweep; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, banner, SHEET.centreX, 438, 40, COLOURS.paper, "center");
}

// ---------------------------------------------------------------- overlays
function drawTitle(ctx, state, t) {
  ctx.fillStyle = "rgba(6,22,48,0.62)";
  ctx.fillRect(SHEET.left, SHEET.top, SHEET.right - SHEET.left, 330);
  text(ctx, "HOUSECALL", SHEET.centreX, 96, 84, "#ffffff", "center");
  text(ctx, "CURLING", SHEET.centreX, 172, 84, COLOURS.sweep, "center");
  text(ctx, "8 ends · 8 stones each · hammer to the loser", SHEET.centreX, 232, 26, COLOURS.paper, "center", 700);
  text(ctx, "Hold the line in the SWEEP WINDOW", SHEET.centreX, 270, 26, COLOURS.gold, "center", 700);
  if (Math.sin(t * 3.4) > -0.25) {
    text(ctx, "CLICK OR PRESS ENTER TO PLAY", SHEET.centreX, 318, 30, "#ffffff", "center");
  }
  void state;
}

function drawMatchEnd(ctx, state) {
  ctx.fillStyle = "rgba(6,22,48,0.82)";
  ctx.fillRect(SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top);
  const won = state.score[0] > state.score[1];
  const tied = state.score[0] === state.score[1];
  text(ctx, tied ? "TIED MATCH" : won ? "YOU WIN!" : "RIVALS WIN", SHEET.centreX, 210, 84, won ? COLOURS.sweep : COLOURS.gold, "center");
  text(ctx, `${state.score[0]} – ${state.score[1]}`, SHEET.centreX, 300, 96, "#ffffff", "center");
  // Per-end scoreboard in the sport's own spirit.
  let y = 392;
  text(ctx, "END", SHEET.centreX - 150, y, 24, COLOURS.muted, "center");
  text(ctx, "YOU", SHEET.centreX, y, 24, TEAMS[0].light, "center");
  text(ctx, "RIVALS", SHEET.centreX + 150, y, 24, TEAMS[1].light, "center");
  state.endScores.forEach((row, i) => {
    y += 34;
    text(ctx, `${i + 1}`, SHEET.centreX - 150, y, 26, COLOURS.paper, "center", 700);
    text(ctx, `${row[0]}`, SHEET.centreX, y, 26, COLOURS.paper, "center", 700);
    text(ctx, `${row[1]}`, SHEET.centreX + 150, y, 26, COLOURS.paper, "center", 700);
  });
  text(ctx, "PRESS R FOR A REMATCH", SHEET.centreX, y + 64, 30, "#ffffff", "center");
}

function drawHelp(ctx) {
  ctx.fillStyle = "rgba(6,22,48,0.93)";
  roundRect(ctx, 300, 110, 680, 580, 18); ctx.fill();
  ctx.strokeStyle = COLOURS.sweep; ctx.lineWidth = 3; ctx.stroke();
  const lines = [
    ["HOW TO PLAY", 40, COLOURS.sweep],
    ["Drag on the ice: direction + weight. Release to throw.", 25, COLOURS.paper],
    ["Arrow keys fine-tune aim and weight; SPACE throws.", 25, COLOURS.paper],
    ["1–4 shot type · Q/E curl direction · D rival level", 25, COLOURS.paper],
    ["While your stone slides: HOLD mouse or SPACE to sweep.", 25, COLOURS.gold],
    ["Sweeping cuts friction and curl — the stone runs farther", 25, COLOURS.paper],
    ["and holds its line. Watch the PROJECTED STOP ring move.", 25, COLOURS.paper],
    ["Closest stone to the button scores; every stone of that", 25, COLOURS.paper],
    ["team closer than the rivals' best counts one.", 25, COLOURS.paper],
    ["Hog line: cross it fully or the stone is removed.", 25, COLOURS.paper],
    ["Free guards (first 4 stones) cannot be taken out.", 25, COLOURS.paper],
    ["Hammer (last stone) passes to the team that lost the end.", 25, COLOURS.paper],
    ["M sound · H help · R restart", 25, COLOURS.muted],
  ];
  lines.forEach(([str, size, colour], i) => {
    text(ctx, str, 640, 168 + i * 40, size, colour, "center", i === 0 ? 800 : 600);
  });
}

export function countingTeam(stones) {
  let best = null;
  for (const s of stones) {
    if (s.out || !inHouse(s)) continue;
    if (!best || distToButton(s) < distToButton(best)) best = s;
  }
  return best;
}
