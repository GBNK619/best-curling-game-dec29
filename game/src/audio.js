// audio.js — all sound is WebAudio oscillators and filtered noise,
// generated in code: no audio files, nothing to download.

let ctx = null;
let muted = false;
let unlocked = false;

// Browsers only allow audio after a gesture; stay silent (and warning-free)
// until the player's first click or keypress.
window.addEventListener("pointerdown", () => { unlocked = true; ensureContext(); }, { once: false });
window.addEventListener("keydown", () => { unlocked = true; ensureContext(); }, { once: false });

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

function tone(freq, dur, type, gain, slideTo) {
  if (muted || !unlocked) return;
  const ac = ensureContext();
  if (!ac) return;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
  amp.gain.setValueAtTime(gain, ac.currentTime);
  amp.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + dur);
}

function noiseBurst(dur, gain, freq) {
  if (muted || !unlocked) return;
  const ac = ensureContext();
  if (!ac) return;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = freq;
  const amp = ac.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start();
}

export function playRelease() { noiseBurst(0.35, 0.10, 900); }
export function playClack(strength) {
  const s = Math.min(1, strength / 240);
  tone(1900 + s * 900, 0.07, "triangle", 0.05 + s * 0.16);
  noiseBurst(0.05, 0.04 + s * 0.10, 3200);
}
export function playSweepTick() { noiseBurst(0.09, 0.035, 2100); }
export function playScore(good) {
  if (good) { tone(523, 0.16, "sine", 0.14); setTimeout(() => tone(784, 0.22, "sine", 0.14), 130); }
  else { tone(392, 0.18, "sine", 0.12); setTimeout(() => tone(262, 0.26, "sine", 0.12), 140); }
}
export function playWhistle() { tone(2200, 0.28, "sine", 0.06, 2600); }
