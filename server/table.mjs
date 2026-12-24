// The game's rounds: players' sessions, balances and pots, bonus rounds under way, and the jackpot pools. All of it is
// decided and kept here; the client only shows it. Amounts are whole pence (or cents). Kept in memory; a host that wants
// them to last gives back what changes() told it (saved).
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { COINS, force, FORCED, FREE_SPINS, JACKPOT, LINES, MAX_WIN_X, newPool, newPots, PAYS, play, poolPence, POTS, REELS, STAKES } from "../engine/engine.mjs";

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
export const MARKETS = read("./markets.json");
const DECLARED = read("../engine/certify.json").declared;
const START_BALANCE = 100_000;
/** A player away for longer than this starts a new session: its clock and net position begin again. */
const SESSION_GAP_MS = 30 * 60_000;
const MAX_PLAYERS = 5000;

const refuse = (status, message) => { throw Object.assign(new Error(message), { status }); };

/**
 * forceTool: whether the test menu may choose the next round. saved: what an earlier table's changes() gave, by key.
 */
export function createTable({ rng, forceTool = false, now = Date.now, saved = [] }) {
  const players = new Map();
  /** One pool for each currency, shared by everyone who plays in it. */
  const pools = Object.fromEntries([...new Set(Object.values(MARKETS).map((m) => m.currency))].map((c) => [c, newPool()]));
  for (const { key, state } of saved) {
    const [kind, id] = key.split(":");
    if (kind === "player" && Object.hasOwn(MARKETS, state.market)) players.set(id, state);
    else if (kind === "pool" && pools[id]) pools[id] = state;
  }
  const changed = new Set();
  /** What has changed since it was last asked: [{ key, state }]. */
  const changes = () => {
    const out = [...changed].map((key) => { const [kind, id] = key.split(":"); return { key, state: kind === "pool" ? pools[id] : players.get(id) }; }).filter((x) => x.state);
    changed.clear();
    return out;
  };
  const player = (id) => {
    const p = players.get(String(id)) ?? refuse(404, "This session has ended. Please reload the game.");
    changed.add(`player:${p.id}`);
    return p;
  };
  const poolOf = (p) => p.ownPool ?? pools[p.currency];
  const setPool = (p, pool) => { if (p.ownPool) p.ownPool = pool; else { pools[p.currency] = pool; changed.add(`pool:${p.currency}`); } };
  const bonusState = (b) => b && {
    pots: b.pots, pot: (b.rounds[b.at] ?? b.rounds.at(-1)).pot, stake: b.stake, freeSpinsLeft: b.rounds.length - b.at, played: b.at, bonusWin: b.won,
  };

  /** Opens a session, or finds the player's own again. tilt: with the test menu, which plays for a pool of its own. */
  function session({ session: id, market, tilt } = {}) {
    let p = players.get(String(id));
    const code = Object.hasOwn(MARKETS, market) ? market : p?.market ?? "UKGC", own = Boolean(tilt && forceTool);
    if (!p || p.market !== code || (tilt !== undefined && Boolean(p.ownPool) !== own)) {
      if (players.size >= MAX_PLAYERS) players.delete(players.keys().next().value);
      p = { id: randomUUID(), market: code, currency: MARKETS[code].currency, balance: START_BALANCE, net: 0, started: now(), seen: now(), stake: 100,
        pots: Object.fromEntries(STAKES.map((s) => [s, newPots()])), bonus: null, forced: null, ownPool: own ? { ...pools[MARKETS[code].currency] } : null };
      players.set(p.id, p);
    }
    if (now() - p.seen > SESSION_GAP_MS) { p.started = now(); p.net = 0; }
    p.seen = now();
    changed.add(`player:${p.id}`);
    if (p.balance < STAKES[0] && !p.bonus) p.balance = START_BALANCE; // it's demo money
    return {
      session: p.id, market: p.market, currency: p.currency, balance: p.balance, net: p.net, sessionMs: now() - p.started, stake: p.stake,
      pots: p.pots, bonus: bonusState(p.bonus), jackpot: poolPence(poolOf(p)), testMenu: Boolean(p.ownPool), settings: MARKETS[p.market],
      game: { stakes: STAKES, lines: LINES, pays: PAYS, coins: COINS.map(([x]) => x), potHits: POTS.ruby.hits, freeSpins: FREE_SPINS, maxWinX: MAX_WIN_X, strips: REELS,
        jackpot: { seed: JACKPOT.seed, ceiling: JACKPOT.ceiling, contribution: JACKPOT.contribution, oneInAtOne: JACKPOT.oneIn / 100 },
        rtp: { total: DECLARED.rtp, jackpot: JACKPOT.contribution + JACKPOT.seed / JACKPOT.oneIn } },
    };
  }

  /** What a screen shows, as every message sends it. */
  const screen = (r) => ({ grid: r.grid, lines: r.lines, coins: r.coins, sacks: r.sacks, collected: r.collectWin ?? r.features?.collect ?? 0 });

  function spin({ session: id, stake }) {
    const p = player(id), s = Number(stake);
    if (!STAKES.includes(s)) refuse(400, "That stake isn't available in this game.");
    if (p.bonus) refuse(409, "Your free spins haven't finished yet.");
    if (p.balance < s) refuse(402, "Your balance is too low for this stake.");
    const input = { rng, stake: s, pots: p.pots[s], pool: poolOf(p) };
    const r = p.forced ? force(p.forced, input) : play(input);
    p.forced = null; p.seen = now(); p.stake = s; p.pots[s] = r.pots;
    setPool(p, r.pool);
    const win = r.jackpot ? r.win : r.baseWin;
    p.balance += win - s; p.net += win - s;
    if (r.bonus?.rounds.length) p.bonus = { stake: s, pots: r.bonus.pots, rounds: r.bonus.rounds, at: 0, won: 0 };
    // (Not worded as free spins: this round is paid for, and whoever reads the messages goes by their names.)
    return {
      round: randomUUID().slice(0, 8), currency: p.currency, totalBet: s, totalWin: win, balance: p.balance, net: p.net, ...screen(r),
      gems: r.gems, pots: r.pots, opened: r.bonus?.pots ?? [], jackpot: r.jackpot, pool: poolPence(poolOf(p)),
    };
  }

  /** The next free spin of the bonus round under way. Its win is paid at once. */
  function freeSpin({ session: id }) {
    const p = player(id), b = p.bonus;
    if (!b) refuse(409, "There are no free spins to play.");
    const r = b.rounds[b.at++];
    b.won += r.win; p.balance += r.win; p.net += r.win; p.seen = now();
    if (b.at === b.rounds.length) p.bonus = null;
    return {
      round: randomUUID().slice(0, 8), currency: p.currency, freeSpin: true, freeSpinsLeft: b.rounds.length - b.at, pot: r.pot, totalBet: b.stake, totalWin: r.win,
      bonusWin: b.won, balance: p.balance, net: p.net, ...screen(r), nextPot: b.rounds[b.at]?.pot ?? null, pool: poolPence(poolOf(p)),
    };
  }

  const jackpot = ({ session: id }) => { const pool = poolOf(players.get(String(id)) ?? player(id)); return { amount: poolPence(pool), units: pool.units }; };

  /** The test menu: what the next paid round brings. */
  function chooseNext({ session: id, outcome }) {
    if (!forceTool) refuse(403, "The test menu is off.");
    const p = player(id);
    if (!p.ownPool) refuse(403, "The test menu is off for this session.");
    if (!FORCED.includes(outcome)) refuse(400, `outcome must be one of ${FORCED.join(", ")}.`);
    p.forced = outcome;
    return { next: outcome };
  }

  return { session, spin, freeSpin, jackpot, force: chooseNext, changes };
}
