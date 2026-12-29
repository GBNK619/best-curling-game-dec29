// ai.js — the rival skip. Reads the house the way a skip does: if you are
// counting, take you out or freeze on you; if the house is empty or theirs,
// draw in behind cover; with hammer late, guard the front.

import { SHEET, SHOTS } from "./config.js";
import { distToButton, inHouse } from "./physics.js";

function bestOf(stones, team) {
  let best = null;
  for (const s of stones) {
    if (s.out || s.team !== team || !inHouse(s)) continue;
    if (!best || distToButton(s) < distToButton(best)) best = s;
  }
  return best;
}

// Decide one delivery. Returns { shot, aimX, aimY, speed, curl } where
// aim is the point the stone is sent toward; main.js turns that into a
// velocity. `rand` is injectable so tests and demos stay deterministic.
export function chooseAiShot(state, difficulty, rand = Math.random) {
  const stones = state.stones;
  const mine = bestOf(stones, 1);
  const theirs = bestOf(stones, 0);
  const thrown = state.thrownCount;
  const err = () => (rand() * 2 - 1);
  let shot = SHOTS[0], aimX = SHEET.centreX, aimY = SHEET.teeY, speed = SHOTS[0].speed;

  if (theirs && (!mine || distToButton(theirs) < distToButton(mine))) {
    // You are counting: remove the shot stone, or freeze onto it when it
    // sits deep and a takeout would roll out the back.
    if (theirs.y < SHEET.teeY - 46 && thrown > 9) {
      shot = SHOTS[3]; aimX = theirs.x; aimY = theirs.y + SHEET.stoneR * 2; speed = shot.speed;
    } else {
      shot = SHOTS[2]; aimX = theirs.x; aimY = theirs.y; speed = shot.speed;
    }
  } else if (mine && thrown < 6) {
    // Counting early: put a guard in front of our stone.
    shot = SHOTS[1]; aimX = mine.x; aimY = 386; speed = shot.speed;
  } else if (mine) {
    // Counting late: draw a second one in, offset from the first.
    shot = SHOTS[0];
    aimX = SHEET.centreX + (mine.x < SHEET.centreX ? 58 : -58);
    aimY = SHEET.teeY + 26; speed = shot.speed;
  } else {
    // Empty house: draw to the button, shaded to one side for cover.
    shot = SHOTS[0];
    aimX = SHEET.centreX + (rand() < 0.5 ? -34 : 34);
    aimY = SHEET.teeY + 10; speed = shot.speed;
  }

  aimX += err() * difficulty.aimError;
  speed += err() * difficulty.speedError;
  // Curl back toward the target: turn into the aim offset.
  const curl = aimX >= SHEET.centreX ? -1 : 1;
  return { shot, aimX, aimY, speed, curl };
}
