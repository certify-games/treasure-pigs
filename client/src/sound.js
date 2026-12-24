// The game's sounds, made as they're played: there are no sound files.
let ctx = null, out = null, on = true;
export function startSound() {
  try {
    ctx ??= new AudioContext();
    if (!out) { out = ctx.createGain(); out.connect(ctx.destination); }
    out.gain.value = on ? 0.22 : 0;
    ctx.resume();
  } catch { /* a browser without sound still plays the game */ }
}
export function setSound(v) { on = v; if (out) out.gain.value = v ? 0.22 : 0; }

function note(freq, at, length, type = "triangle", level = 1, to = freq) {
  if (!ctx || !on || document.hidden) return;
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(to, t + length);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(level, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  o.connect(g).connect(out);
  o.start(t); o.stop(t + length + 0.02);
}
const run = (freqs, gap, length, type, level) => freqs.forEach((f, i) => note(f, i * gap, length, type, level));
export const sounds = {
  press: () => note(420, 0, 0.07, "square", 0.25),
  spin: () => note(180, 0, 0.35, "sawtooth", 0.25, 420),
  stop: () => note(150, 0, 0.12, "sine", 1, 70),
  big: () => { run([523, 659, 784, 1047, 1319, 1568], 0.1, 0.3); run([1047, 1319, 1568, 2093], 0.12, 0.4, "sine", 0.6); },
  returned: () => note(440, 0, 0.15, "sine", 0.4),
  coin: () => run([1319, 1760], 0.06, 0.18, "square", 0.25),
  gem: () => run([880, 1175], 0.07, 0.25, "sine", 0.7),
  pot: () => run([392, 523, 659, 784, 1047, 1319], 0.1, 0.4),
  jackpot: () => run([523, 659, 784, 1047, 784, 1047, 1319, 1568, 1319, 1568, 2093], 0.13, 0.5),
};
