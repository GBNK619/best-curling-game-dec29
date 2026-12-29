// config.js — every rink measurement, colour and tuning number in one place.
// Physics runs in canvas pixels: the sheet is compressed lengthwise so the
// whole end (hack, hog line, house) fits one screen seen from above.

export const VIEW = { w: 1280, h: 800 };

export const SHEET = {
  left: 356,          // ice left edge
  right: 924,         // ice right edge
  top: 18,
  bottom: 782,
  centreX: 640,
  teeY: 196,          // button / tee line height
  hogY: 548,          // hog line: a stone must fully cross it
  backY: 34,          // back line: stones past it are out
  hackY: 716,         // where every stone is delivered from
  houseR: 152,        // 12-foot ring radius
  stoneR: 17,
};

export const MATCH = {
  ends: 8,
  stonesPerTeam: 8,
  freeGuardStones: 4, // first 4 stones of an end: guards are protected
};

export const TEAMS = [
  { id: 0, name: "YOU", stone: "#e63946", dark: "#8f1d2c", light: "#ffb3ba" },
  { id: 1, name: "RIVALS", stone: "#ffd60a", dark: "#9a7b00", light: "#fff3b0" },
];

// Shot presets: suggested delivery speed (px/s) and where the aim starts.
export const SHOTS = [
  { id: "draw",    label: "DRAW",    key: "1", speed: 252, aimY: SHEET.teeY,      blurb: "into house" },
  { id: "guard",   label: "GUARD",   key: "2", speed: 218, aimY: 392,             blurb: "in front" },
  { id: "takeout", label: "TAKEOUT", key: "3", speed: 392, aimY: SHEET.teeY,      blurb: "smash out" },
  { id: "freeze",  label: "FREEZE",  key: "4", speed: 262, aimY: SHEET.teeY + 40, blurb: "stop on theirs" },
];

export const DIFFICULTY = [
  { id: "club",  label: "CLUB",  aimError: 26, speedError: 16 },
  { id: "pro",   label: "PRO",   aimError: 13, speedError: 8 },
  { id: "skip",  label: "SKIP",  aimError: 6,  speedError: 4 },
];

export const ICE = {
  friction: 58,        // px/s^2 of plain sliding deceleration
  curlAccel: 13,       // sideways px/s^2 at full rotation, grows as stone slows
  sweepFrictionCut: 0.30, // sweeping removes this share of friction
  sweepCurlCut: 0.62,     // ...and this share of curl, so the line holds
  restitution: 0.92,   // stone-on-stone bounciness
  stopSpeed: 4,        // below this a stone is at rest
  maxSpeed: 470,
  minSpeed: 150,
};

export const COLOURS = {
  navy: "#0a2242",
  navyDeep: "#061630",
  ice: "#dceefb",
  iceEdge: "#b9d9f2",
  line: "#2b6cb0",
  hog: "#d64550",
  ringBlue: "#1d6fb8",
  ringRed: "#d64550",
  ink: "#0b1f3a",
  paper: "#f4f9ff",
  muted: "#9fc3e8",
  sweep: "#22d3ee",
  gold: "#ffd60a",
};
