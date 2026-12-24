// The game's return worked out exactly from the strips: every reel stops anywhere with the same chance, on its own.
import { COINS, FREE_SPINS, JACKPOT, linePay, LINES, POTS, REELS } from "../engine/engine.mjs";

const SYMS = [..."PTMCAKQJWOSREB"];
const share = (strip, s) => strip.filter((x) => x === s).length / strip.length;
const coinMean = COINS.reduce((n, [x, w]) => n + x * w, 0) / COINS.reduce((n, [, w]) => n + w, 0);

/** A set of reels: what lines and Collect return, as a share of the stake (before the cap). */
export function setReturn(strips) {
  const p = strips.map((s) => SYMS.map((x) => [x, share(s, x)]).filter(([, v]) => v));
  let lines = 0;
  const walk = (c, line, q) => { if (c === 5) { lines += q * linePay(line).pay; return; } for (const [s, v] of p[c]) walk(c + 1, [...line, s], q * v); };
  walk(0, [], 1);
  const win = strips.map((s) => s.map((_, i) => [0, 1, 2].map((r) => s[(i + r) % s.length])));
  const mean = (c, f) => win[c].reduce((n, w) => n + f(w), 0) / win[c].length, count = (w, x) => w.filter((s) => s === x).length;
  let collect = 0;
  for (const s of [0, 4]) for (let c = 0; c < 5; c++) collect += s === c ? mean(c, (w) => count(w, "S") * count(w, "O")) : mean(s, (w) => count(w, "S")) * mean(c, (w) => count(w, "O"));
  return { lines, collect: collect * coinMean };
}

/** The whole game. */
export function exact() {
  const base = setReturn(REELS.base), jackpotChance = 100 / JACKPOT.oneIn, played = 1 - jackpotChance; // at a stake of 100
  const hitsPerSpin = Object.fromEntries(Object.entries(POTS).map(([k, { symbol }]) => [k, REELS.base.reduce((n, s) => n + 3 * share(s, symbol), 0)]));
  const pots = Object.fromEntries(Object.entries(POTS).map(([k, { hits }]) => {
    const r = setReturn(REELS[k]), every = hits / hitsPerSpin[k];
    return [k, { every, perFreeSpin: r.lines + r.collect, rtp: ((r.lines + r.collect) * FREE_SPINS) / every }];
  }));
  const bonus = Object.values(pots).reduce((n, p) => n + p.rtp, 0);
  const jackpot = JACKPOT.contribution + (JACKPOT.seed / 100) * jackpotChance;
  return { lines: base.lines * played, collect: base.collect * played, bonus: bonus * played, jackpot, pots, rtp: (base.lines + base.collect + bonus) * played + jackpot };
}

/** How often a screen pays anything. Every line pay starts with a run of three. windows: what each reel can show. */
function hitRate(windows) {
  // Without a run of three, reels 4 and 5 matter only through a coin on either and a sack on the last.
  const tail = new Map(), n45 = windows[3].length * windows[4].length;
  for (const d of windows[3]) for (const e of windows[4]) { const k = `${+(has(d, "O") || has(e, "O"))}${+has(e, "S")}`; tail.set(k, (tail.get(k) || 0) + 1 / n45); }
  let hits = 0;
  for (const a of windows[0]) for (const b of windows[1]) for (const c of windows[2]) {
    if (LINES.some((l) => linePay([a[l[0]], b[l[1]], c[l[2]], "-", "-"]).pay > 0)) { hits += 1; continue; }
    const coin = [a, b, c].some((w) => has(w, "O")), sack = has(a, "S");
    for (const [k, p] of tail) if ((coin || k[0] === "1") && (sack || k[1] === "1")) hits += p;
  }
  return hits / (windows[0].length * windows[1].length * windows[2].length);
}

/** How often a round pays anything, and how often it opens a pot (which always comes with that pot's gem on screen). */
export function frequencies(strips = REELS.base) {
  const windows = strips.map((s) => s.map((_, i) => [0, 1, 2].map((r) => s[(i + r) % s.length])));
  const base = hitRate(windows);
  let none = 1, extra = 0;
  for (const { symbol, hits } of Object.values(POTS)) {
    const perSpin = strips.reduce((m, s) => m + 3 * share(s, symbol), 0) / hits;
    none *= 1 - perSpin;
    extra += perSpin * (1 - hitRate(windows.map((w) => (w.some((x) => has(x, symbol)) ? w.filter((x) => has(x, symbol)) : w))));
  }
  return { hit: base + extra, bonus: 1 - none };
}
const has = (w, x) => w.includes(x);
