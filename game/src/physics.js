// physics.js — sliding, curl, sweeping and stone-on-stone collisions.
// One step function drives the real stones and the projected-stop ghost,
// so the ghost ring the sweeper chases is physics, not decoration.

import { ICE, SHEET } from "./config.js";

export function makeStone(team, x, y) {
  return { team, x, y, vx: 0, vy: 0, curl: 1, spin: 0, moving: false, out: false, thrown: false };
}

export function speedOf(s) { return Math.hypot(s.vx, s.vy); }

// Advance one stone by dt seconds. `sweeping` only helps the delivered
// stone while it still has pace: it cuts friction (stone travels farther)
// and cuts curl (the line holds straighter) — the SWEEP WINDOW bargain.
export function stepStone(s, dt, sweeping) {
  const sp = speedOf(s);
  if (sp <= 0) { s.moving = false; return; }
  const ux = s.vx / sp, uy = s.vy / sp;
  // Curl bites harder as the stone slows, like a real turning handle.
  const curlShare = Math.min(1, 190 / (sp + 60));
  let curl = ICE.curlAccel * curlShare * s.curl;
  let friction = ICE.friction;
  if (sweeping) {
    // The sweep window closes as the stone dies: full effect above
    // 150 px/s, fading to nothing at a crawl, so late sweeping cannot
    // rescue a stone that was thrown far too light.
    const windowOpen = Math.max(0, Math.min(1, (sp - 35) / 115));
    friction *= 1 - ICE.sweepFrictionCut * windowOpen;
    curl *= 1 - ICE.sweepCurlCut * windowOpen;
  }
  // Perpendicular to travel; curl sign picks the turning direction.
  s.vx += (-uy * curl - ux * friction) * dt;
  s.vy += (ux * curl - uy * friction) * dt;
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  s.spin += s.curl * dt * (2.2 - Math.min(1.6, sp / 220));
  if (speedOf(s) < ICE.stopSpeed || (s.vx * ux + s.vy * uy) <= 0) {
    s.vx = 0; s.vy = 0; s.moving = false;
  } else {
    s.moving = true;
  }
}

// Elastic-ish collision between equal stones: exchange the velocity
// component along the line of centres, scaled by restitution, and
// separate any overlap so stones never interpenetrate.
export function collideStones(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const min = SHEET.stoneR * 2;
  const d2 = dx * dx + dy * dy;
  if (d2 >= min * min || d2 === 0) return 0;
  const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
  const push = (min - d) / 2;
  a.x -= nx * push; a.y -= ny * push;
  b.x += nx * push; b.y += ny * push;
  const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (rel <= 0) return 0;
  const impulse = rel * ICE.restitution;
  a.vx -= impulse * nx; a.vy -= impulse * ny;
  b.vx += impulse * nx; b.vy += impulse * ny;
  a.moving = speedOf(a) >= ICE.stopSpeed;
  b.moving = speedOf(b) >= ICE.stopSpeed;
  if (!a.moving) { a.vx = 0; a.vy = 0; }
  if (!b.moving) { b.vx = 0; b.vy = 0; }
  return rel; // impact strength, for the clack sound and screen shake
}

export function stepAllStones(stones, dt, sweptStone, sweeping) {
  let hardestHit = 0;
  for (const s of stones) {
    if (s.out) continue;
    stepStone(s, dt, sweeping && s === sweptStone);
  }
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      if (stones[i].out || stones[j].out) continue;
      hardestHit = Math.max(hardestHit, collideStones(stones[i], stones[j]));
    }
  }
  return hardestHit;
}

export function anyMoving(stones) {
  return stones.some((s) => !s.out && s.moving);
}

// Project where a stone would stop if nobody touches it again (or if the
// sweeper keeps sweeping): clone it, run the same integrator forward,
// stop early at the first stone it would meet. Returns the stop point
// plus the sampled path, for the ghost ring and the aim preview.
export function projectStop(stone, stones, sweeping) {
  const ghost = { ...stone };
  const path = [{ x: ghost.x, y: ghost.y }];
  const dt = 1 / 60;
  for (let i = 0; i < 60 * 14; i++) {
    stepStone(ghost, dt, sweeping);
    if (i % 4 === 0) path.push({ x: ghost.x, y: ghost.y });
    for (const other of stones) {
      if (other === stone || other.out) continue;
      const dx = other.x - ghost.x, dy = other.y - ghost.y;
      if (dx * dx + dy * dy < (SHEET.stoneR * 2) ** 2) {
        path.push({ x: ghost.x, y: ghost.y });
        return { x: ghost.x, y: ghost.y, path, hits: other };
      }
    }
    if (!ghost.moving) break;
  }
  path.push({ x: ghost.x, y: ghost.y });
  return { x: ghost.x, y: ghost.y, path, hits: null };
}

// A stone is in the house when any part of it touches the 12-foot ring.
export function inHouse(s) {
  return Math.hypot(s.x - SHEET.centreX, s.y - SHEET.teeY) <= SHEET.houseR + SHEET.stoneR;
}

export function distToButton(s) {
  return Math.hypot(s.x - SHEET.centreX, s.y - SHEET.teeY);
}

// Out of play: past the back line, off either side, or (checked by the
// rules at rest) never fully across the hog line without touching a stone.
export function offSheet(s) {
  return s.y - SHEET.stoneR < SHEET.backY - 14
    || s.x - SHEET.stoneR < SHEET.left - 6
    || s.x + SHEET.stoneR > SHEET.right + 6
    || s.y > SHEET.bottom + 30;
}

export function crossedHog(s) {
  return s.y + SHEET.stoneR < SHEET.hogY;
}
