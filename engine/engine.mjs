// Treasure Pigs maths (certify.games/engine@1). Fictional demo game for certify.games.
//
// 5 reels, 3 rows, 20 fixed lines. Everything a round can bring is worked out here, in whole pence (or cents):
//   lines     3, 4 or 5 of a kind from the left. The flag is wild.
//   collect   coins carry a multiple of the stake. Each pig with a sack (reels 1 and 5) pays every coin on screen.
//   pots      a ruby, emerald or sapphire adds one hit to its pot. A full pot plays 10 free spins on its own reels.
//   jackpot   1% of every stake goes into a pool. A draw before the reels, by the size of the stake, wins all of it.
//
// play() has no state of its own: the caller keeps the pots and the pool (the game server for each player and stake,
// createEngine below for a simulation).
import REELS from "./reels.json" with { type: "json" };

export { REELS };
export const SYMBOLS = {
  P: "Captain Pig", T: "Parrot", M: "Treasure map", C: "Compass", A: "A", K: "K", Q: "Q", J: "J",
  W: "Pirate flag", O: "Coin", S: "Pig with a sack", R: "Ruby", E: "Emerald", B: "Sapphire", G: "Golden Boar",
};

/** Rows (0 top to 2 bottom) that each line takes on the five reels. */
export const LINES = [
  [1, 1, 1, 1, 1], [0, 0, 0, 0, 0], [2, 2, 2, 2, 2], [0, 1, 2, 1, 0], [2, 1, 0, 1, 2],
  [0, 0, 1, 2, 2], [2, 2, 1, 0, 0], [1, 0, 0, 0, 1], [1, 2, 2, 2, 1], [0, 1, 1, 1, 0],
  [2, 1, 1, 1, 2], [1, 0, 1, 2, 1], [1, 2, 1, 0, 1], [0, 1, 0, 1, 0], [2, 1, 2, 1, 2],
  [1, 1, 0, 1, 1], [1, 1, 2, 1, 1], [0, 2, 0, 2, 0], [2, 0, 2, 0, 2], [0, 2, 2, 2, 0],
];

/** Pays for 3, 4 and 5 of a kind, as multiples of the line bet (a twentieth of the stake). */
export const PAYS = {
  W: [50, 200, 1000], P: [40, 150, 750], T: [30, 120, 400], M: [20, 80, 300], C: [15, 50, 150],
  A: [10, 30, 100], K: [10, 25, 100], Q: [5, 20, 75], J: [5, 20, 75],
};

export const STAKES = [20, 40, 100, 200, 300, 500];

/** What a coin can be worth (times the stake), and how often out of 100. */
export const COINS = [[0.5, 55], [1, 27], [2, 10], [3, 4], [5, 3], [10, 1]];

/** Each pot: the gem that fills it, and the hits it takes. */
export const POTS = { ruby: { symbol: "R", hits: 20 }, emerald: { symbol: "E", hits: 20 }, sapphire: { symbol: "B", hits: 20 } };
export const FREE_SPINS = 10;

/** The most that lines, coins and free spins can pay in a round, times the stake. The jackpot is on top. */
export const MAX_WIN_X = 2000;

/**
 * The jackpot. The pool is kept in hundredths of a penny, so that 1% of the smallest stake is a whole number: a stake
 * of s pence adds s. It starts at seed and stops at ceiling. What it can't hold goes to the reserve, for the next one.
 */
export const JACKPOT = { seed: 100_000, ceiling: 1_000_000, oneIn: 20_000_000, contribution: 0.01 };
export const newPots = () => ({ ruby: 0, emerald: 0, sapphire: 0 });
export const newPool = () => ({ units: JACKPOT.seed * 100, reserve: 0 });
export const poolPence = (pool) => Math.floor(pool.units / 100);

const ROWS = [0, 1, 2];
const COIN_TOTAL = COINS.reduce((n, [, w]) => n + w, 0);

function fill(pool, units) {
  const all = pool.units + units, most = JACKPOT.ceiling * 100;
  return all <= most ? { units: all, reserve: pool.reserve } : { units: most, reserve: pool.reserve + all - most };
}
function pay(pool) {
  const win = poolPence(pool);
  return { win, pool: fill({ units: JACKPOT.seed * 100, reserve: 0 }, pool.reserve + pool.units - win * 100) };
}

function coinValue(rng) {
  let n = rng.int(COIN_TOTAL);
  for (const [x, w] of COINS) if ((n -= w) < 0) return x;
}

/** The best pay on one line: its first symbol, with wilds standing in, or the wilds it starts with. */
export function linePay(s) {
  let wilds = 0;
  while (wilds < 5 && s[wilds] === "W") wilds++;
  const first = wilds < 5 ? s[wilds] : "W";
  let n = wilds;
  if (PAYS[first]) while (n < 5 && (s[n] === first || s[n] === "W")) n++;
  const asWilds = wilds >= 3 ? PAYS.W[wilds - 3] : 0, asFirst = n >= 3 && PAYS[first] ? PAYS[first][n - 3] : 0;
  return asWilds > asFirst ? { pay: asWilds, symbol: "W", count: wilds } : { pay: asFirst, symbol: first, count: asFirst ? n : 0 };
}

export const gridAt = (strips, stops) => strips.map((strip, c) => ROWS.map((r) => strip[(stops[c] + r) % strip.length]));

/** What a screen pays. value() gives each coin's multiple as it is found, reel by reel from the top. */
export function evaluate(grid, stake, value) {
  const bet = stake / LINES.length, lines = [], coins = [], sacks = [], gems = [];
  let lineWin = 0, collectWin = 0;
  for (let i = 0; i < LINES.length; i++) {
    const rows = LINES[i];
    // Only a run of three can pay.
    const a = grid[0][rows[0]], b = grid[1][rows[1]];
    if (a !== b && a !== "W" && b !== "W") continue;
    const { pay: x, symbol, count } = linePay(rows.map((r, c) => grid[c][r]));
    if (!x) continue;
    lines.push({ line: i + 1, symbol, count, win: x * bet, cells: rows.slice(0, count).map((r, c) => [c, r]) });
    lineWin += x * bet;
  }
  for (let c = 0; c < 5; c++) for (const r of ROWS) {
    const s = grid[c][r];
    if (s === "O") coins.push({ cell: [c, r], x: value() });
    else if (s === "S") sacks.push([c, r]);
    else if (s === "R" || s === "E" || s === "B") gems.push({ cell: [c, r], symbol: s });
  }
  for (const coin of coins) coin.value = Math.round(coin.x * stake);
  const total = coins.reduce((n, x) => n + x.value, 0);
  if (sacks.length) collectWin = total * sacks.length;
  return { win: lineWin + collectWin, lineWin, collectWin, lines, coins, sacks, gems };
}

/**
 * One paid round, with everything it brings: the free spins of any pot it fills are worked out here too, and the game
 * shows them one by one. pots and pool are read, never changed; the result holds the new ones.
 */
export function play({ rng, stake, pots, pool }) {
  let nextPool = fill(pool, stake);
  if (rng.int(JACKPOT.oneIn) < stake) {
    const won = pay(nextPool);
    return jackpotRound(won.win, won.pool, pots);
  }
  return reelsRound({ rng, stake, pots, pool: nextPool, stops: REELS.base.map((s) => rng.int(s.length)) });
}

/** The winning jackpot combination. It isn't on the reels' strips, so it has no stops: it only ever shows this win. */
function jackpotRound(win, pool, pots) {
  const grid = [["J", "G", "A"], ["K", "G", "Q"], ["A", "G", "J"], ["Q", "G", "K"], ["J", "G", "A"]];
  return { win, features: { lines: 0, collect: 0, bonus: 0, jackpot: win }, grid, lines: [], coins: [], sacks: [], gems: [],
    jackpot: { win, cells: grid.map((_, c) => [c, 1]) }, pots, pool, bonus: null, capped: false };
}

function reelsRound({ rng, stake, pots, pool, stops }) {
  const grid = gridAt(REELS.base, stops), most = MAX_WIN_X * stake;
  const base = evaluate(grid, stake, () => coinValue(rng));
  const next = { ...pots }, opened = [];
  for (const { symbol } of base.gems) {
    const name = Object.keys(POTS).find((k) => POTS[k].symbol === symbol);
    if (++next[name] >= POTS[name].hits) { next[name] = 0; opened.push(name); }
  }
  const spins = [];
  let left = most - base.win, capped = left < 0, bonusWin = 0;
  for (const pot of opened) for (let i = 1; i <= FREE_SPINS && left > 0; i++) {
    const at = REELS[pot].map((s) => rng.int(s.length)), g = gridAt(REELS[pot], at);
    const e = evaluate(g, stake, () => coinValue(rng));
    const win = Math.min(e.win, left);
    if (win < e.win || win === left) capped = true;
    left -= win; bonusWin += win;
    spins.push({ pot, number: i, of: FREE_SPINS, stops: at, grid: g, ...e, win });
  }
  const win = Math.min(base.win, most) + bonusWin;
  return {
    win, features: { lines: base.lineWin, collect: base.collectWin, bonus: bonusWin, jackpot: 0 }, stops, grid,
    lines: base.lines, coins: base.coins, sacks: base.sacks, gems: base.gems, baseWin: Math.min(base.win, most), pots: next, pool, capped, jackpot: null,
    bonus: opened.length ? { triggered: true, win: bonusWin, spins: spins.length, pots: opened, rounds: spins } : null,
  };
}

/**
 * The test menu's rounds: a real round of the kind asked for, found by drawing until one comes. Never used by play().
 * kind: win, collect, ruby, emerald, sapphire or jackpot.
 */
export function force(kind, { rng, stake, pots, pool }) {
  if (kind === "jackpot") {
    const won = pay(fill(pool, stake));
    return jackpotRound(won.win, won.pool, pots);
  }
  const start = POTS[kind] ? { ...pots, [kind]: POTS[kind].hits - 1 } : pots, after = fill(pool, stake);
  for (let i = 0; i < 100_000; i++) {
    const r = reelsRound({ rng, stake, pots: start, pool: after, stops: REELS.base.map((s) => rng.int(s.length)) });
    if (kind === "win" ? r.features.lines > stake && !r.bonus && !r.features.collect : kind === "collect" ? r.features.collect && r.coins.length > 1 && !r.bonus
      : r.bonus?.pots.length === 1 && r.bonus.pots[0] === kind) return r;
  }
  throw new Error(`No ${kind} came up`);
}
export const FORCED = ["win", "collect", ...Object.keys(POTS), "jackpot"];

/** The engine a simulation plays: one player at one stake, with a pool of their own. */
export function createEngine({ rng }) {
  let pots = newPots(), pool = newPool();
  return {
    spin({ stake }) {
      const r = play({ rng, stake, pots, pool });
      pots = r.pots; pool = r.pool;
      return r;
    },
  };
}
