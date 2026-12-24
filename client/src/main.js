// Treasure Pigs: the client. It shows what the game server decides, and decides nothing itself.
//   ?jurisdiction=UKGC|MGA|US-NJ|US-PA   the market's settings
//   ?api=                                the game server (this address's api/ by default)
//   ?tilt=1                              the test menu, if the server allows it
//   ?faults=no_clock,cut_off             things done wrong on purpose (FAULTS, below)
import { loadArt, GEMS } from "./art.js";
import { box, C, disc, down, paragraph, text, wrap } from "./draw.js";
import { layoutFor } from "./layout.js";
import { drawBlock, paginate, sections } from "./rules.js";
import { setSound, sounds, startSound } from "./sound.js";

const query = new URLSearchParams(location.search);
const MARKET = (query.get("jurisdiction") || "UKGC").toUpperCase();
const API = (query.get("api") || "api").replace(/\/$/, "");
const TICKET = query.get("ticket") || "";
const POT_NAMES = { ruby: "Ruby", emerald: "Emerald", sapphire: "Sapphire" }, GEM_POT = { R: "ruby", E: "emerald", B: "sapphire" };
const FAULTS = {
  auto_spin: "Auto-spin where it's banned", fast_spins: "Spins that are too fast", small_wins: "Small wins celebrated", no_clock: "No clock",
  no_rtp: "No RTP in the rules", wrong_line: "Wrong winning line shown", balance: "Balance out by a penny", cut_off: "Coin values cut off",
};
const faults = new Set((query.get("faults") || "").split(",").filter((f) => Object.hasOwn(FAULTS, f)));

const canvas = document.getElementById("game"), g = canvas.getContext("2d");
let L = layoutFor(innerWidth, innerHeight), art = null, S = null, pages = [];
let hot = [], held = null, dirty = true, clockSkew = 0, spaceDown = false;
const tweens = new Set();
const ui = { modal: "loading", page: 0, error: "", sound: remembered("sound") !== "off" };
const play = {
  busy: false, nextAt: 0, balance: 0, net: 0, win: 0, stake: 100, pots: {}, pool: 0, message: null, wins: null, dim: false, bonus: null, scene: "base",
  auto: null, collect: null, flying: [], coins: [], next: null, jackpotWon: 0, big: null,
};

// ---------- Small things ----------
function remembered(key, value) {
  try { if (value === undefined) return localStorage.getItem(`treasure-pigs:${key}`); localStorage.setItem(`treasure-pigs:${key}`, value); } catch { return null; }
}
const SIGNS = { GBP: "£", EUR: "€", USD: "$" };
const money = (p) => `${p < 0 ? "−" : ""}${SIGNS[S?.currency ?? "GBP"]}${(Math.abs(p) / 100).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const two = (n) => String(n).padStart(2, "0");
const now = () => performance.now();
const wait = (ms) => new Promise((r) => setTimeout(r, Math.max(0, ms)));
const ease = (t) => 1 - (1 - t) ** 3;
/** Runs step(0 to 1) over ms, once a frame. */
const tween = (ms, step) => new Promise((done) => tweens.add({ from: now(), ms, step, done }));

async function call(path, input = {}) {
  let r;
  try {
    r = await fetch(`${API}/${path}`, { method: "POST", headers: { "content-type": "application/json", ...(TICKET ? { "x-game-ticket": TICKET } : {}) }, body: JSON.stringify({ session: S?.session ?? remembered(MARKET), ...input }) });
  } catch { throw Object.assign(new Error("The connection to the game was lost. Reload the game to carry on."), { reload: true }); }
  const out = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(out.error || "Something went wrong. Please reload the game."), { reload: r.status !== 402 });
  return out;
}
function fail(e) {
  console.error(e);
  play.auto = null; play.busy = false;
  ui.error = e.message; ui.modal = e.reload === false ? "problem" : "ended";
  dirty = true;
}

// ---------- The reels ----------
// Each reel is a tape that moves down. Position k of the tape shows at row k + pos, so new symbols come from below zero.
const reels = Array.from({ length: 5 }, () => ({ pos: 0, speed: 0, tape: new Map(), shift: 0, landing: null, blur: false }));
const stripOf = (c) => S.game.strips[play.bonus?.pot ?? "base"][c];
function symbolAt(c, k) {
  const reel = reels[c];
  if (!reel.tape.has(k)) { const strip = stripOf(c); reel.tape.set(k, { s: strip[(((k + reel.shift) % strip.length) + strip.length) % strip.length] }); }
  return reel.tape.get(k);
}
function showGrid(grid, coins = []) {
  reels.forEach((reel, c) => { Object.assign(reel, { pos: 0, speed: 0, landing: null, blur: false }); reel.tape.clear(); place(c, 0, grid, coins); });
}
function place(c, at, grid, coins) {
  for (let r = 0; r < 3; r++) reels[c].tape.set(r - at, { s: grid[c][r], value: coins.find((x) => x.cell[0] === c && x.cell[1] === r)?.value });
}
const SPEED = 24; // symbols a second
function startReels() {
  reels.forEach((reel, c) => { reel.shift = Math.floor(Math.random() * 40); reel.landing = null; reel.speed = 1; reel.blur = true; reel.startAt = now() + c * 40; });
}
function landReel(c, grid, coins) {
  const reel = reels[c], to = Math.ceil(reel.pos) + 5;
  for (const k of [...reel.tape.keys()]) if (k > 6 - Math.floor(reel.pos)) reel.tape.delete(k);
  place(c, to, grid, coins);
  return new Promise((done) => { reel.landing = { from: reel.pos, to, at: now(), ms: ((to - reel.pos) / SPEED) * 1000 * 1.5, done }; });
}
function moveReels(dt) {
  let moving = false;
  reels.forEach((reel, c) => {
    if (reel.landing) {
      moving = true;
      const { from, to, at, ms, done } = reel.landing, t = Math.min(1, (now() - at) / ms), k = 1.1, u = t - 1;
      reel.pos = from + (to - from) * (1 + (k + 1) * u ** 3 + k * u ** 2);
      reel.blur = t < 0.45;
      if (t === 1) {
        // Back to the start of the tape, holding what landed and a neighbour on each side.
        const kept = [-1, 0, 1, 2, 3].map((r) => [r, symbolAt(c, r - to)]);
        Object.assign(reel, { pos: 0, speed: 0, landing: null, blur: false, tape: new Map(kept) });
        sounds.stop(); done();
      }
    } else if (reel.speed && now() >= reel.startAt) { moving = true; reel.pos += SPEED * dt * Math.min(1, (now() - reel.startAt) / 180); }
    else if (reel.speed) moving = true;
  });
  return moving;
}

// ---------- A round ----------
const cycleMs = () => (faults.has("fast_spins") ? 1100 : S.settings.minCycleMs);
const canSpin = () => !play.busy && !ui.modal && now() >= play.nextAt;
const cellBox = (c, r) => ({ x: L.reels.x + c * (L.reels.w + L.reels.gap), y: L.reels.y + r * L.reels.h, w: L.reels.w, h: L.reels.h });
const centre = (b) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
const say = (s, big = false) => { play.message = s ? { s, big } : null; dirty = true; };
const setBalance = (n) => { play.balance = n + (faults.has("balance") ? 1 : 0); };

async function turn(request, firstStop, gap) {
  const t0 = now();
  Object.assign(play, { wins: null, collect: null, win: 0, flying: [], big: null });
  say(play.bonus ? "" : play.auto ? "Good luck" : "");
  startReels(); sounds.spin(); dirty = true;
  const r = await request;
  for (let c = 0, landed = []; c < 5; c++) {
    await wait(t0 + firstStop + c * gap - now());
    landed.push(landReel(c, r.grid, r.coins));
    if (c === 4) await Promise.all(landed);
  }
  return r;
}

async function countUp(from, to, ms, show) {
  if (from === to) return show(to);
  await tween(ms, (t) => show(t === 1 ? to : Math.round(from + (to - from) * ease(t))));
}

/** Gems fly to their pots, winning lines light up, coins are collected, and the win counts up. */
async function showResult(r, stake) {
  if (r.gems?.length) await Promise.all(r.gems.map(async ({ cell, symbol }) => {
    const pot = GEM_POT[symbol], from = centre(cellBox(...cell)), to = centre(L.pots[Object.keys(POT_NAMES).indexOf(pot)]), it = { symbol, ...from, size: L.reels.h * 0.8 };
    play.flying.push(it);
    await tween(550, (t) => { const e = ease(t); it.x = from.x + (to.x - from.x) * e; it.y = from.y + (to.y - from.y) * e - Math.sin(t * Math.PI) * 40; it.size = L.reels.h * (0.8 - 0.5 * e); });
    play.flying.splice(play.flying.indexOf(it), 1);
    sounds.gem();
    play.pots[stake][pot] = Math.min(S.game.potHits, play.pots[stake][pot] + 1);
  }));
  if (r.lines.length) play.wins = { lines: r.lines, at: now() };
  if (r.collected) {
    play.collect = { total: 0, sacks: r.sacks };
    for (const sack of r.sacks) for (const coin of r.coins) {
      const from = centre(cellBox(...coin.cell)), to = centre(cellBox(...sack)), it = { symbol: "O", value: coin.value, ...from, size: L.reels.h * 0.8 };
      play.flying.push(it);
      await tween(300, (t) => { const e = ease(t); it.x = from.x + (to.x - from.x) * e; it.y = from.y + (to.y - from.y) * e; it.size = L.reels.h * (0.8 - 0.45 * e); });
      play.flying.splice(play.flying.indexOf(it), 1);
      play.collect.total += coin.value;
      sounds.coin();
    }
  }
  const before = r.balance - r.totalWin, celebrated = r.totalWin > stake || (faults.has("small_wins") && r.totalWin > 0);
  if (!r.totalWin) say("");
  else if (celebrated && !r.jackpot) {
    // What won is shown first, then the celebration covers the reels while the win counts up. Nothing needs pressing.
    await wait(700);
    play.big = { at: now() };
    sounds.big();
    await countUp(0, r.totalWin, Math.min(2200, 900 + (r.totalWin / stake) * 60), (n) => { play.win = n; setBalance(before + n); say(`WIN ${money(n)}`, true); });
    await wait(900);
    play.big = null;
    if (play.wins) play.wins.at = now();
  } else if (!r.jackpot) { sounds.returned(); play.win = r.totalWin; say(`Returned ${money(r.totalWin)}`); }
  if (!r.jackpot) setBalance(r.balance);
  play.net = r.net;
  dirty = true;
}

async function spin() {
  if (!canSpin()) return;
  const stake = play.stake;
  if (play.balance < stake) { play.auto = null; ui.error = "Your balance is too low for this stake. Choose a lower stake to carry on."; ui.modal = "problem"; dirty = true; return; }
  const t0 = now(), fast = faults.has("fast_spins"), startBalance = play.balance, startNet = play.net;
  play.busy = true; play.nextAt = t0 + cycleMs();
  play.balance -= stake; play.net -= stake; play.next = null;
  if (play.auto) play.auto.left--;
  try {
    const r = await turn(call("spin", { stake }), fast ? 250 : 950, fast ? 50 : 200);
    await showResult(r, stake);
    if (r.jackpot) await jackpot(r);
    play.pool = r.pool;
    if (r.opened.length) { play.auto = null; await bonus(r, stake); }
    play.pots[stake] = r.pots;
  } catch (e) {
    if (e.reload === false) { play.balance = startBalance; play.net = startNet; }
    reels.forEach((reel) => { reel.speed = 0; reel.pos = Math.round(reel.pos); reel.blur = false; });
    return fail(e);
  }
  play.busy = false; dirty = true;
  await wait(play.nextAt - now());
  dirty = true;
  if (play.auto) {
    const { left, limit, net } = play.auto;
    if (left <= 0) play.auto = null;
    else if (net - play.net + stake > limit) { play.auto = null; say("Auto-spin has ended: your loss limit was reached."); }
    else if (!ui.modal) spin();
    else play.auto = null;
  }
}

const untilClosed = (modal, ms) => new Promise((done) => {
  ui.modal = modal; ui.close = () => { clearTimeout(timer); ui.modal = null; ui.close = null; dirty = true; done(); };
  const timer = ms ? setTimeout(() => ui.close?.(), ms) : 0;
  dirty = true;
});

async function jackpot(r) {
  play.auto = null;
  play.jackpotWon = 0;
  play.wins = { lines: [{ line: 0, symbol: "G", count: 5, win: r.jackpot.win, cells: r.jackpot.cells }], at: now() };
  play.pool = r.jackpot.win;
  sounds.jackpot();
  say("GOLDEN BOAR JACKPOT!", true);
  await wait(1800);
  const closed = untilClosed("jackpot", 0), before = r.balance - r.jackpot.win;
  await countUp(0, r.jackpot.win, 2600, (n) => { play.jackpotWon = n; });
  play.win = r.jackpot.win; setBalance(before + r.jackpot.win); play.jackpotDone = true; dirty = true;
  await closed;
  play.jackpotDone = false;
  say(`JACKPOT ${money(r.jackpot.win)}`, true);
}

/** The free spins of the pots that opened, one by one. state: from a round just played, or from a session opened again. */
async function bonus(r, stake, state = { pot: r.opened[0], freeSpinsLeft: r.opened.length * S.game.freeSpins, bonusWin: 0, played: 0 }) {
  const before = r?.grid, resumed = !r;
  play.busy = true;
  await wait(r ? 900 : 0);
  let pot = null, left = state.freeSpinsLeft, played = state.played;
  play.bonus = { pot: state.pot, left, won: state.bonusWin, resumed };
  while (left > 0) {
    if (state.pot !== pot) {
      pot = state.pot;
      Object.assign(play.bonus, { pot, left });
      Object.assign(play, { scene: pot, wins: null, win: 0 }); say("");
      sounds.pot();
      await untilClosed("opened", 8000);
      play.bonus.resumed = false;
    }
    const t0 = now();
    play.bonus.left = left - 1;
    const f = await turn(call("free-spin"), 750, 170);
    await showResult(f, stake);
    left = f.freeSpinsLeft; played++;
    Object.assign(play.bonus, { left, won: f.bonusWin, played });
    if (f.nextPot) state.pot = f.nextPot;
    play.pool = f.pool; dirty = true;
    await wait(Math.max(t0 + 2600 - now(), f.totalWin ? 900 : 350));
  }
  play.bonus.played = played;
  await untilClosed("summary", 10_000);
  const won = play.bonus.won;
  play.bonus = null;
  Object.assign(play, { scene: "base", wins: null, collect: null, win: won });
  if (before) showGrid(before, r.coins);
  say(won > stake ? `FREE SPINS WIN ${money(won)}` : won ? `Returned ${money(won)}` : "", won > stake);
}

// ---------- Opening the game ----------
async function open(fresh = false) {
  try {
    S = await call("session", { session: fresh ? undefined : remembered(MARKET), market: MARKET, tilt: query.get("tilt") === "1" });
  } catch (e) { return fail(Object.assign(e, { reload: true })); }
  remembered(MARKET, S.session);
  clockSkew = Date.now() - S.sessionMs;
  Object.assign(play, { net: S.net, stake: S.bonus?.stake ?? S.stake, pots: structuredClone(S.pots), pool: S.jackpot });
  setBalance(S.balance);
  showGrid([["A", "P", "K"], ["Q", "W", "R"], ["E", "J", "O"], ["M", "T", "B"], ["K", "S", "A"]], [{ cell: [2, 2], value: S.game.coins[2] * play.stake }]);
  ui.modal = "splash"; dirty = true;
  window.__certify = { ready: true, session: S.session };
}
function enter() {
  startSound(); setSound(ui.sound); sounds.press();
  ui.modal = null; dirty = true;
  if (S.bonus) { const b = S.bonus; S.bonus = null; bonus(null, b.stake, { ...b }).then(() => { play.busy = false; dirty = true; }, fail); }
}
setInterval(async () => { if (S && !play.busy && !document.hidden && ui.modal !== "ended") try { const { amount } = await call("jackpot"); if (!play.busy && amount !== play.pool) { play.pool = amount; dirty = true; } } catch { /* the next spin will say */ } }, 4000);
setInterval(() => { dirty = true; }, 1000); // the clock

// ---------- Drawing ----------
const sprites = new Map();
/** A symbol drawn once at the size it's needed, and kept. */
function symbol(ctx, s, x, y, w, h, blur = false) {
  const k = L.scale * (devicePixelRatio || 1), key = `${s}:${Math.round(w)}:${Math.round(h)}:${blur}`;
  let it = sprites.get(key);
  if (!it) {
    it = document.createElement("canvas"); it.width = Math.max(1, Math.round(w * k)); it.height = Math.max(1, Math.round(h * k));
    const c = it.getContext("2d"), size = Math.min(it.width, it.height), left = (it.width - size) / 2, up = (it.height - size) / 2;
    if (blur) { c.globalAlpha = 0.085; for (let i = -12; i <= 12; i++) c.drawImage(art.symbols[s], left, up + i * size * 0.024, size, size); } else c.drawImage(art.symbols[s], left, up, size, size);
    sprites.set(key, it);
  }
  ctx.drawImage(it, x, y, w, h);
}
const press = (id, shape, fn, enabled = true) => { if (enabled) hot.push({ id, ...shape, fn }); };
const isHeld = (id) => held === id;

function button(id, x, y, w, h, label, fn, { enabled = true, size = L.font, main = false, on = false } = {}) {
  g.globalAlpha = enabled ? 1 : 0.4;
  box(g, x, y + (isHeld(id) ? 2 : 0), w, h, Math.min(12, h / 3), main ? down(g, y, h, "#fde68a", "#f59e0b") : on ? "#b45309" : down(g, y, h, "#2f4270", "#182444"), main ? "#7c2d12" : C.line, 2);
  text(g, label, x + w / 2, y + h / 2 + (isHeld(id) ? 2 : 0) + 1, { size, align: "center", max: w - 14, weight: 800, color: main ? "#3b1604" : C.text });
  g.globalAlpha = 1;
  press(id, { x, y, w, h }, fn, enabled);
}
function round(id, x, y, r, draw, fn, { enabled = true, main = false } = {}) {
  g.globalAlpha = enabled ? 1 : 0.42;
  disc(g, x, y + (isHeld(id) ? 2 : 0), r, main ? down(g, y - r, r * 2, "#fde68a", "#f59e0b", "#c2410c") : down(g, y - r, r * 2, "#2f4270", "#182444"), main ? "#7c2d12" : C.line, r / 14 + 1);
  draw(x, y + (isHeld(id) ? 2 : 0), r);
  g.globalAlpha = 1;
  press(id, { x: x - r, y: y - r, w: r * 2, h: r * 2, r }, fn, enabled);
}
function drawScene(width, height) {
  const img = art.scenes[play.scene], k = Math.max(width / 1600, height / 900);
  g.drawImage(img, (width - 1600 * k) / 2, (height - 900 * k) * 0.6, 1600 * k, 900 * k);
  g.fillStyle = "rgba(11,18,38,.22)"; g.fillRect(0, 0, width, height);
}

function drawTop() {
  const t = L.top, f = t.font, mid = t.rows === 2 ? t.h * 0.3 : t.h / 2, two2 = t.rows === 2 ? t.h * 0.8 : mid;
  box(g, t.x, t.y, t.w, t.h, 0, "rgba(6,11,26,.78)");
  const r = t.r, icon = (id, x, draw, fn) => round(id, x, mid, r, draw, fn, { enabled: !ui.modal });
  const pen = (w) => { g.strokeStyle = C.text; g.fillStyle = C.text; g.lineWidth = w; g.lineCap = "round"; g.lineJoin = "round"; };
  icon("exit", r + 8, (x, y, q) => { pen(1.6); g.beginPath(); g.moveTo(x - q * 0.55, y); g.lineTo(x, y - q * 0.5); g.lineTo(x + q * 0.55, y); g.moveTo(x - q * 0.36, y); g.lineTo(x - q * 0.36, y + q * 0.5); g.lineTo(x + q * 0.36, y + q * 0.5); g.lineTo(x + q * 0.36, y); g.stroke(); }, () => { ui.modal = "exit"; });
  icon("info", t.w - r - 8, (x, y, q) => text(g, "i", x, y + 1, { size: q * 1.4, align: "center", weight: 800 }), () => { ui.modal = "rules"; ui.page = 0; pages = []; });
  icon("sound", t.w - r * 3 - 18, (x, y, q) => {
    pen(1.6); g.beginPath(); g.moveTo(x - q * 0.55, y - q * 0.2); g.lineTo(x - q * 0.25, y - q * 0.2); g.lineTo(x + q * 0.05, y - q * 0.5); g.lineTo(x + q * 0.05, y + q * 0.5); g.lineTo(x - q * 0.25, y + q * 0.2); g.lineTo(x - q * 0.55, y + q * 0.2); g.closePath(); g.fill();
    g.beginPath(); if (ui.sound) g.arc(x + q * 0.08, y, q * 0.45, -0.9, 0.9); else { g.moveTo(x + q * 0.25, y - q * 0.25); g.lineTo(x + q * 0.65, y + q * 0.25); g.moveTo(x + q * 0.65, y - q * 0.25); g.lineTo(x + q * 0.25, y + q * 0.25); } g.stroke();
  }, () => { ui.sound = !ui.sound; startSound(); setSound(ui.sound); remembered("sound", ui.sound ? "on" : "off"); });
  // Safer gambling, beside the icons.
  const sw = f * 7.4, sx = t.w - r * 4 - 30 - sw;
  text(g, "Safer gambling", sx + sw / 2, mid + 1, { size: f, align: "center", color: C.gold, max: sw });
  press("safer", { x: sx, y: mid - r, w: sw, h: r * 2 }, () => { ui.modal = "safer"; }, !ui.modal);
  const d = new Date(), secs = Math.max(0, Math.floor((Date.now() - clockSkew) / 1000)), times = faults.has("no_clock") ? [] : [["Time", `${two(d.getHours())}:${two(d.getMinutes())}`], ["Session", `${two(Math.floor(secs / 3600))}:${two(Math.floor(secs / 60) % 60)}:${two(secs % 60)}`]];
  const items = [...times, ["Net position", money(play.net)]], start = t.rows === 2 ? 10 : r * 2 + 26, room = t.rows === 2 ? t.w - 20 : f * 34;
  items.reduce((x, [k, v]) => {
    text(g, k, x, two2 + 1, { size: f, color: C.muted }); const kw = g.measureText(k).width + f * 0.45;
    text(g, v, x + kw, two2 + 1, { size: f, weight: 700 });
    return x + room / items.length;
  }, start);
}

function drawLogo() {
  const { x, y, w, size, lines } = L.logo, words = lines === 2 ? ["TREASURE", "PIGS"] : ["TREASURE PIGS"];
  words.forEach((s, i) => { const ly = y + (i - (lines - 1) / 2) * size * 1.05; text(g, s, x, ly, { size: lines === 2 && i ? size * 1.15 : size, weight: 900, align: "center", max: w, outline: "#5b1a0a", color: down(g, ly - size / 2, size, "#fff3b0", "#f59e0b") }); });
}
function drawJackpot() {
  const { x, y, w, h } = L.jackpot;
  box(g, x, y, w, h, 12, down(g, y, h, "#5b1023", "#2a0713"), "#fbbf24", 2.5);
  text(g, "GOLDEN BOAR JACKPOT", x + w / 2, y + h * 0.24, { size: h * 0.24, weight: 800, align: "center", color: "#fde68a", max: w - 20 });
  text(g, money(play.pool), x + w / 2, y + h * 0.66, { size: h * 0.52, weight: 900, align: "center", max: w - 24 });
}
function drawPots() {
  Object.keys(POT_NAMES).forEach((name, i) => {
    const b = L.pots[i], hits = play.pots[play.stake]?.[name] ?? 0, of = S.game.potHits, ph = b.h * 0.7, pw = Math.min(b.w, ph * 1.2), x = b.x + (b.w - pw) / 2, y = b.y + b.h * 0.1;
    // The heap of gems behind the rim grows with each hit.
    const heap = Math.ceil((hits / of) * 9), gemSize = pw * 0.24, letter = { ruby: "R", emerald: "E", sapphire: "B" }[name];
    for (let k = 0; k < heap; k++) { const row = k < 4 ? 0 : k < 7 ? 1 : 2, n = [4, 3, 2][row], j = k - [0, 4, 7][row]; symbol(g, letter, x + pw / 2 + (j - (n - 1) / 2) * gemSize * 0.86 - gemSize / 2, y + ph * 0.3 - gemSize * (0.45 + row * 0.5), gemSize, gemSize); }
    g.drawImage(art.pots[name], x, y, pw, ph);
    text(g, `${hits} / ${of}`, x + pw / 2, y + ph * 0.68, { size: ph * 0.23, weight: 800, align: "center", max: pw * 0.7 });
    text(g, `${POT_NAMES[name]} pot`, b.x + b.w / 2, b.y + b.h * 0.91, { size: Math.max(L.font * 0.8, b.h * 0.12), weight: 700, align: "center", max: b.w, outline: C.ink });
  });
}
function drawFeature() {
  const { x, y, w, h } = L.feature, b = play.bonus, wide = w > h, light = GEMS[b.pot][0];
  box(g, x, y, w, h, 14, C.panel, GEMS[b.pot][1], 3);
  const items = [["FREE SPINS LEFT", String(b.left)], ["FREE SPINS WIN", money(b.won)]];
  items.forEach(([k, v], i) => {
    const cx = wide ? x + w * (0.25 + i * 0.5) : x + w / 2, cy = wide ? y + h * 0.62 : y + h * (0.42 + i * 0.33), size = Math.min(L.font * 2.1, h * 0.26);
    text(g, k, cx, cy - size * 0.95, { size: L.font * 0.85, weight: 800, align: "center", color: light, max: (wide ? w / 2 : w) - 16 });
    text(g, v, cx, cy, { size, weight: 900, align: "center", max: (wide ? w / 2 : w) - 16 });
  });
  text(g, `${POT_NAMES[b.pot]} free spins`, x + w / 2, y + (wide ? h * 0.17 : h * 0.12), { size: L.font * 1.15, weight: 800, align: "center", color: C.gold, max: w - 16 });
}

const LINE_COLOURS = ["#fde047", "#4ade80", "#60a5fa", "#f472b6", "#fb923c", "#a78bfa", "#2dd4bf"];
function shownWins() {
  if (!play.wins) return null;
  const { lines, at } = play.wins, t = now() - at;
  if (lines.length === 1) return { lines, one: lines[0] };
  if (t < 1300) return { lines, one: null };
  const one = lines[Math.floor((t - 1300) / 1500) % lines.length];
  return { lines: [one], one };
}
const shownCells = (l) => (faults.has("wrong_line") ? l.cells.map(([c, r]) => [c, (r + 1) % 3]) : l.cells);
function drawReels() {
  const R = L.reels, p = R.frame, wins = shownWins(), lit = new Set(wins?.lines.flatMap((l) => shownCells(l).map(String)) ?? []);
  if (play.collect) for (const cell of play.collect.sacks) lit.add(String(cell));
  box(g, R.x - p, R.y - p, R.width + p * 2, R.height + p * 2, 16, down(g, R.y, R.height, "#6b3f1d", "#3b1f0d"), "#fbbf24", 3);
  g.save(); g.beginPath(); g.roundRect(R.x, R.y, R.width, R.height, 8); g.clip();
  reels.forEach((reel, c) => {
    const x = R.x + c * (R.w + R.gap);
    g.fillStyle = down(g, R.y, R.height, "#f6e3bd", "#fff6df", "#ecd3a2"); g.fillRect(x, R.y, R.w, R.height);
    for (let k = Math.floor(-reel.pos) - 1; k <= Math.ceil(3 - reel.pos); k++) {
      const row = k + reel.pos;
      if (row <= -1 || row >= 3) continue;
      const it = symbolAt(c, k), y = R.y + row * R.h, size = Math.min(R.w, R.h) * 0.92, still = !reel.speed && !reel.landing, won = still && lit.has(`${c},${row}`);
      if (still && wins && !won) g.globalAlpha = 0.45;
      const grow = won ? 1 + 0.045 * Math.sin(now() / 140) : 1, s = size * grow;
      if (won) box(g, x + 3, y + 3, R.w - 6, R.h - 6, 10, "rgba(251,191,36,.35)", "#ea580c", 3);
      symbol(g, it.s, x + (R.w - size) / 2 - (s - size) / 2, y + (R.h - size) / 2 - (s - size) / 2, s, s, reel.blur);
      if (it.value !== undefined && !reel.blur) coinValue(it.value, x + R.w / 2, y + R.h / 2 + size * 0.1, size);
      g.globalAlpha = 1;
    }
    g.fillStyle = "rgba(59,31,13,.75)"; if (c) g.fillRect(x - R.gap, R.y, R.gap, R.height);
  });
  g.restore();
  if (wins) wins.lines.forEach((l) => {
    if (!l.line) return;
    const pts = shownCells(l).map(([c, r]) => centre(cellBox(c, r))), colour = LINE_COLOURS[(l.line - 1) % LINE_COLOURS.length];
    g.lineJoin = "round"; g.lineCap = "round";
    for (const [w, s] of [[R.h * 0.075, "rgba(15,23,42,.8)"], [R.h * 0.04, colour]]) { g.beginPath(); pts.forEach((q, i) => g[i ? "lineTo" : "moveTo"](q.x, q.y)); g.strokeStyle = s; g.lineWidth = w; g.stroke(); }
  });
  if (wins?.one?.line && !play.big) { const l = wins.one, q = centre(cellBox(...shownCells(l)[1])), w = R.w * 1.4, h = R.h * 0.25; q.y += R.h / 2; box(g, q.x - w / 2, q.y - h / 2, w, h, h / 2, "rgba(11,18,38,.92)", LINE_COLOURS[(l.line - 1) % LINE_COLOURS.length], 2); text(g, `Line ${l.line}: ${money(l.win)}`, q.x, q.y + 1, { size: h * 0.56, weight: 800, align: "center", max: w - 16 }); }
  if (play.collect) for (const cell of play.collect.sacks) { const b = cellBox(...cell), h = R.h * 0.27; box(g, b.x + 4, b.y + 4, b.w - 8, h, h / 2, "#064e3b", "#fde68a", 2); text(g, money(play.collect.total), b.x + b.w / 2, b.y + 4 + h / 2 + 1, { size: h * 0.62, weight: 900, align: "center", max: b.w - 18 }); }
  for (const f of play.flying) { symbol(g, f.symbol, f.x - f.size / 2, f.y - f.size / 2, f.size, f.size); if (f.value !== undefined) coinValue(f.value, f.x, f.y + f.size * 0.1, f.size); }
}
/** Big Win: for any spin that pays more than its stake. Never for less, unless the small wins fault is on. */
function drawBigWin() {
  const R = L.reels, t = (now() - play.big.at) / 1000, cx = R.x + R.width / 2, cy = R.y + R.height / 2, size = Math.min(R.width * 0.15, R.height * 0.27);
  g.save(); g.beginPath(); g.roundRect(R.x, R.y, R.width, R.height, 8); g.clip();
  g.fillStyle = `rgba(11,18,38,${0.8 * Math.min(1, t * 5)})`; g.fillRect(R.x, R.y, R.width, R.height);
  g.fillStyle = "rgba(251,191,36,.2)";
  for (let i = 0; i < 12; i++) { const a = t * 0.35 + (i * Math.PI) / 6; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, R.width, a, a + 0.24); g.fill(); }
  // Coins thrown up from the bottom of the reels, falling back down.
  const coin = size * 0.62;
  for (let i = 0; i < 16; i++) {
    const s = t - (i % 8) * 0.13, side = i % 2 ? 1 : -1;
    if (s < 0) continue;
    const x = cx + side * (R.width * 0.12 + s * R.width * (0.1 + (i % 5) * 0.045)), y = R.y + R.height + coin - s * R.height * (1.5 + (i % 3) * 0.2) + s * s * R.height * 0.85;
    symbol(g, "O", x - coin / 2, y - coin / 2, coin, coin);
  }
  g.restore();
  const p = Math.min(1, t / 0.35), grow = 1 + 1.9 * (p - 1) ** 3 + 0.9 * (p - 1) ** 2, beat = 1 + 0.02 * Math.sin(t * 7); // grows in, a little too far, then settles
  const big = size * Math.max(0.01, grow) * beat;
  text(g, "BIG WIN!", cx, cy - size * 0.55, { size: big, weight: 900, align: "center", max: R.width * 0.94, outline: "#5b1a0a", color: down(g, cy - size, size, "#fff3b0", "#f59e0b") });
  text(g, money(play.win), cx, cy + size * 0.62, { size: size * 0.8, weight: 900, align: "center", max: R.width * 0.9, outline: "#5b1a0a" });
}
function coinValue(value, x, y, size) {
  const s = value % 100 ? money(value) : money(value).replace(/\.00$/, "");
  g.save();
  if (faults.has("cut_off")) { g.beginPath(); g.rect(x - size / 2, y - size * 0.3, size * 0.55, size * 0.6); g.clip(); }
  text(g, s, x, y, { size: size * 0.3, weight: 900, align: "center", max: size * 0.74, outline: "#fff8dc", color: "#4a1d06" });
  g.restore();
}

function drawBottom() {
  const meter = (b, label, value) => { box(g, b.x, b.y, b.w, b.h, 10, C.panel, C.line, 1.5); text(g, label, b.x + b.w / 2, b.y + b.h * 0.27, { size: b.h * 0.22, align: "center", color: C.muted, weight: 700 }); text(g, value, b.x + b.w / 2, b.y + b.h * 0.67, { size: b.h * 0.38, align: "center", weight: 800, max: b.w - 12 }); };
  meter(L.balance, "BALANCE", money(play.balance));
  meter(L.win, "WIN", money(play.win));
  const b = L.stake, free = !play.busy && !ui.modal && !play.auto;
  g.globalAlpha = free || ui.modal ? 1 : 0.55;
  box(g, b.x, b.y, b.w, b.h, 12, down(g, b.y, b.h, "#2f4270", "#182444"), C.gold, 2);
  text(g, "STAKE", b.x + b.w / 2, b.y + b.h * 0.26, { size: b.h * 0.2, align: "center", color: C.muted, weight: 700 });
  text(g, money(play.stake), b.x + b.w / 2, b.y + b.h * 0.64, { size: b.h * 0.36, align: "center", weight: 800, max: b.w - 44 });
  g.fillStyle = C.gold; g.beginPath(); const ax = b.x + b.w - 14, ay = b.y + b.h * 0.6; g.moveTo(ax - 6, ay + 4); g.lineTo(ax + 6, ay + 4); g.lineTo(ax, ay - 5); g.fill();
  g.globalAlpha = 1;
  press("stake", b, () => { ui.modal = "stake"; }, free);

  const { x, y, r } = L.spin;
  if (play.auto) round("spin", x, y, r, (cx, cy) => { text(g, "STOP", cx, cy - r * 0.16, { size: r * 0.42, weight: 900, align: "center" }); text(g, `${play.auto.left} left`, cx, cy + r * 0.3, { size: r * 0.26, weight: 700, align: "center" }); }, () => { play.auto = null; say(""); }, { enabled: !ui.modal });
  else round("spin", x, y, r, (cx, cy) => {
    text(g, "SPIN", cx, cy + 1, { size: r * 0.5, weight: 900, align: "center", color: "#3b1604" });
    g.strokeStyle = "#7c2d12"; g.lineWidth = r * 0.07; g.lineCap = "round"; g.beginPath(); g.arc(cx, cy, r * 0.76, -2.5, -0.64); g.stroke(); g.beginPath(); g.arc(cx, cy, r * 0.76, 0.64, 2.5); g.stroke();
  }, () => spin(), { enabled: !play.busy && now() >= play.nextAt && !(ui.modal && ui.modal !== "splash"), main: true });
  const choices = autoChoices();
  if (choices.length && !play.auto) round("auto", L.auto.x, L.auto.y, L.auto.r, (cx, cy, q) => text(g, "AUTO", cx, cy + 1, { size: q * 0.55, weight: 900, align: "center", max: q * 1.6 }), () => { ui.modal = "auto"; ui.count = choices[0]; ui.limit = 10 * play.stake; }, { enabled: free });
  if (play.message) text(g, play.message.s, L.message.x, L.message.y, { size: play.message.big ? L.message.size * 1.2 : L.message.size, weight: play.message.big ? 900 : 700, align: "center", max: L.message.w, color: play.message.big ? "#fde047" : C.text, outline: C.ink });
  text(g, "Demo game. No real money.", L.note.x, L.note.y, { size: L.font * 0.72, align: "center", color: C.muted, max: L.name === "landscape" ? 190 : 400 });
  if (S.testMenu) button("test", L.test.x, L.test.y, L.test.w, L.test.h, "TEST", () => { ui.modal = "test"; }, { enabled: free, size: L.font * 0.9 });
}
const autoChoices = () => (S.settings.autoSpins.length ? S.settings.autoSpins : faults.has("auto_spin") ? [10, 25, 50, 100] : []);

// ---------- Panels ----------
const shade = () => { g.fillStyle = "rgba(5,9,22,.72)"; g.fillRect(-L.left / L.scale, -L.up / L.scale, L.w + (2 * L.left) / L.scale, L.h + (2 * L.up) / L.scale); };
const close = () => { ui.modal = null; };
/** A box in the middle with a title, and room for what goes in it. Returns where that starts. */
function dialog(title, tall, { closable = true } = {}) {
  shade();
  const w = L.box.w, f = L.font, h = Math.min(L.h - 12, tall + f * 3.8), x = (L.w - w) / 2, y = (L.h - h) / 2;
  box(g, x, y, w, h, 16, down(g, y, h, "#22345f", "#111b36"), C.gold, 3);
  text(g, title, x + w / 2, y + f * 1.6, { size: f * 1.4, weight: 900, align: "center", color: C.gold, max: w - f * 6 });
  if (closable) cross(x + w - f * 1.7, y + f * 1.6);
  return { x: x + f * 1.2, y: y + f * 3, w: w - f * 2.4 };
}
function cross(x, y) {
  const r = L.font * 1.15;
  round("close", x, y, r, (cx, cy) => { g.strokeStyle = C.text; g.lineWidth = 2.6; g.lineCap = "round"; g.beginPath(); g.moveTo(cx - r * 0.36, cy - r * 0.36); g.lineTo(cx + r * 0.36, cy + r * 0.36); g.moveTo(cx + r * 0.36, cy - r * 0.36); g.lineTo(cx - r * 0.36, cy + r * 0.36); g.stroke(); }, close);
}
function choices(at, list, perRow, h, label, chosen, pick, idOf = String) {
  const gap = L.font * 0.5, w = (at.w - gap * (perRow - 1)) / perRow;
  list.forEach((v, i) => button(idOf(v), at.x + (i % perRow) * (w + gap), at.y + Math.floor(i / perRow) * (h + gap), w, h, label(v), () => pick(v), { on: chosen(v) }));
  return at.y + Math.ceil(list.length / perRow) * (h + gap);
}
const tallOf = (s, w) => wrap(g, s, w, L.font).length * L.font * 1.38;
const notice = (title, s, label, fn, closable) => {
  const w = L.box.w - L.font * 2.4, bh = L.font * 2.6, at = dialog(title, tallOf(s, w) + bh + L.font, { closable });
  const h = paragraph(g, s, at.x, at.y, at.w, { size: L.font, align: "center" });
  button("ok", at.x + at.w * 0.25, at.y + h + L.font * 0.8, at.w * 0.5, bh, label, fn, { main: true });
};

const PANELS = {
  splash() {
    shade();
    const f = L.font, cx = L.w / 2, up = L.name === "portrait", cards = [["O", "Collect the coins"], ["E", "Fill a pot for free spins"], ["G", "Win the Golden Boar jackpot"]];
    text(g, "TREASURE PIGS", cx, L.h * (up ? 0.12 : 0.17), { size: f * (up ? 3 : 4), weight: 900, align: "center", max: L.w - 40, outline: "#5b1a0a", color: "#fcd34d" });
    const cw = up ? L.w * 0.72 : L.w * 0.26, ch = up ? L.h * 0.17 : L.h * 0.42, gap = f, y0 = L.h * (up ? 0.2 : 0.29);
    cards.forEach(([s, label], i) => {
      const x = up ? cx - cw / 2 : cx + (i - 1) * (cw + gap) - cw / 2, y = up ? y0 + i * (ch + gap) : y0, size = Math.min(cw, ch) * 0.62;
      box(g, x, y, cw, ch, 14, C.panel, C.gold, 2);
      symbol(g, s, x + cw / 2 - size / 2, y + ch * 0.07, size, size);
      text(g, label, x + cw / 2, y + ch * 0.85, { size: f * 1.05, weight: 800, align: "center", max: cw - 16 });
    });
    const bw = Math.min(L.w * 0.6, f * 15), bh = f * 3.2;
    button("play", cx - bw / 2, L.h * (up ? 0.83 : 0.8), bw, bh, "PLAY", enter, { main: true, size: f * 1.5 });
  },
  rules() {
    const P = L.panel, f = L.font, pad = f * 1.3, foot = f * 3.4, headH = f * 3.2;
    shade();
    box(g, P.x, P.y, P.w, P.h, 16, down(g, P.y, P.h, "#22345f", "#101a35"), C.gold, 3);
    pages = paginate(g, sections({ game: S.game, settings: { ...S.settings, autoSpins: autoChoices() }, money, stake: play.stake, noRtp: faults.has("no_rtp") }), P.w - pad * 2, P.h - headH - foot, L);
    ui.page = Math.min(ui.page, pages.length - 1);
    const page = pages[ui.page];
    text(g, page.title, P.x + P.w / 2, P.y + headH / 2, { size: f * 1.45, weight: 900, align: "center", color: C.gold, max: P.w - f * 7 });
    for (const { b, y } of page.blocks) drawBlock(g, b, P.x + pad, P.y + headH + y, P.w - pad * 2, L, symbol);
    const by = P.y + P.h - foot / 2, bw = f * 5, bh = f * 2.4, n = pages.length;
    button("back", P.x + pad, by - bh / 2, bw, bh, "‹ Back", () => { ui.page--; }, { enabled: ui.page > 0 });
    button("next", P.x + P.w - pad - bw, by - bh / 2, bw, bh, "Next ›", () => { ui.page++; }, { enabled: ui.page < n - 1 });
    const gap = Math.min(f * 1.1, (P.w - pad * 2 - bw * 2 - f) / n);
    for (let i = 0; i < n; i++) disc(g, P.x + P.w / 2 + (i - (n - 1) / 2) * gap, by - f * 0.55, f * 0.24, i === ui.page ? C.gold : "rgba(255,255,255,.3)");
    text(g, `Page ${ui.page + 1} of ${n}`, P.x + P.w / 2, by + f * 0.5, { size: f * 0.8, align: "center", color: C.muted });
    cross(P.x + P.w - f * 1.8, P.y + headH / 2);
  },
  stake() {
    const f = L.font, h = f * 3, at = dialog("Choose your stake", h * 2 + f);
    choices(at, S.game.stakes, 3, h, money, (v) => v === play.stake, (v) => { play.stake = v; Object.assign(play, { wins: null, win: 0, collect: null }); say(""); reels.forEach((r) => r.tape.forEach((it) => { delete it.value; })); close(); }, (v) => `stake-${v}`);
  },
  auto() {
    const f = L.font, h = f * 2.3, at = dialog("Auto-spin", h * 3 + f * 7);
    text(g, "How many spins", at.x, at.y + f * 0.5, { size: f, color: C.muted }); at.y += f * 1.4;
    at.y = choices(at, autoChoices(), 4, h, String, (v) => v === ui.count, (v) => { ui.count = v; }, (v) => `count-${v}`) + f * 0.4;
    text(g, "Stop if I lose more than", at.x, at.y + f * 0.5, { size: f, color: C.muted }); at.y += f * 1.4;
    at.y = choices(at, [5, 10, 20, 50].map((n) => n * play.stake), 4, h, money, (v) => v === ui.limit, (v) => { ui.limit = v; }, (v) => `limit-${v}`) + f * 0.6;
    button("start-auto", at.x + at.w * 0.2, at.y, at.w * 0.6, h * 1.15, `Start ${ui.count} spins`, () => { play.auto = { left: ui.count, limit: ui.limit, net: play.net }; close(); spin(); }, { main: true });
  },
  test() {
    const f = L.font, small = L.name === "landscape", h = f * (small ? 1.9 : 2.4), list = Object.keys(FAULTS), n = L.name === "portrait" ? 2 : 3, rows = Math.ceil(6 / n) + Math.ceil(list.length / (n - 1 || 1));
    const at = dialog("Test menu", rows * (h + f * 0.5) + f * 4.2);
    text(g, "Bring on with the next spin", at.x, at.y + f * 0.5, { size: f, color: C.muted }); at.y += f * 1.4;
    // (The one chosen isn't marked: the buttons look the same each time, so PlayTest can find them again. The message says what's next.)
    const NAMES = { win: "Line win", collect: "Collect", ruby: "Ruby bonus", emerald: "Emerald bonus", sapphire: "Sapphire bonus", jackpot: "Jackpot" };
    at.y = choices(at, Object.keys(NAMES), n, h, (v) => NAMES[v], () => false, async (v) => { try { await call("force", { outcome: v }); play.next = v; close(); say(`Next spin: ${NAMES[v]}`); } catch (e) { fail(e); } }, (v) => `force-${v}`) + f * 0.4;
    text(g, "Break something on purpose", at.x, at.y + f * 0.5, { size: f, color: C.muted }); at.y += f * 1.4;
    choices(at, list, n - 1 || 1, h, (v) => `${faults.has(v) ? "✓ " : ""}${FAULTS[v]}`, (v) => faults.has(v), (v) => { if (!faults.delete(v)) faults.add(v); }, (v) => `fault-${v}`);
  },
  safer() { notice("Safer gambling", `Set limits, take a break or exclude yourself in your account settings. ${S.settings.help}`, "Close", close); },
  exit() { notice("Leave the game?", "Your balance and your pots are saved.", "Leave the game", () => { ui.modal = "splash"; play.wins = null; }); },
  problem() { notice("Sorry", ui.error, "OK", close, false); },
  ended() { shade(); notice("Sorry", ui.error, "Reload the game", () => location.reload(), false); },
  opened() {
    const f = L.font, b = play.bonus, size = f * 6, s = { ruby: "More Pirate Flags on the reels", emerald: "More Coins and Collect pigs", sapphire: "No Q or J on the reels" }[b.pot];
    const at = dialog(b.resumed ? "Your free spins carry on" : `The ${POT_NAMES[b.pot].toLowerCase()} pot opens`, size + f * 7, { closable: false });
    g.drawImage(art.pots[b.pot], at.x + at.w / 2 - size * 0.6, at.y, size * 1.2, size);
    text(g, `${b.resumed ? b.left : S.game.freeSpins} free spins`, at.x + at.w / 2, at.y + size + f * 1.2, { size: f * 1.8, weight: 900, align: "center", max: at.w });
    text(g, s, at.x + at.w / 2, at.y + size + f * 2.8, { size: f, align: "center", max: at.w });
    button("ok", at.x + at.w * 0.25, at.y + size + f * 4, at.w * 0.5, f * 2.6, "Start", () => ui.close(), { main: true });
  },
  summary() {
    const f = L.font, b = play.bonus, at = dialog("Free spins finished", f * 8.5, { closable: false });
    text(g, b.won ? "You won" : "No win this time", at.x + at.w / 2, at.y + f * 0.6, { size: f * 1.1, align: "center" });
    text(g, money(b.won), at.x + at.w / 2, at.y + f * 2.7, { size: f * 2.6, weight: 900, align: "center", color: C.gold, max: at.w });
    text(g, `in ${b.played} free spins`, at.x + at.w / 2, at.y + f * 4.7, { size: f, align: "center" });
    button("ok", at.x + at.w * 0.25, at.y + f * 5.8, at.w * 0.5, f * 2.6, "Continue", () => ui.close(), { main: true });
  },
  jackpot() {
    shade();
    const f = L.font, cx = L.w / 2, size = Math.min(L.w, L.h) * 0.42, t = now() / 1000;
    for (let i = 0; i < 26; i++) { const x = (i * 97.3) % L.w, y = ((t * (90 + (i % 5) * 34) + i * 71) % (L.h + 60)) - 40; symbol(g, "O", x, y, f * 1.8, f * 1.8); }
    symbol(g, "G", cx - size / 2, L.h * 0.08, size, size);
    text(g, "GOLDEN BOAR JACKPOT", cx, L.h * 0.08 + size + f * 1.4, { size: f * 2.2, weight: 900, align: "center", max: L.w - 30, outline: "#5b1a0a", color: C.gold });
    text(g, money(play.jackpotWon), cx, L.h * 0.08 + size + f * 4.8, { size: f * 3.6, weight: 900, align: "center", max: L.w - 30, outline: "#5b1a0a" });
    if (play.jackpotDone) button("ok", cx - f * 6, L.h * 0.08 + size + f * 7.2, f * 12, f * 2.8, "Continue", () => ui.close(), { main: true });
  },
};

function draw() {
  const d = devicePixelRatio || 1, W = Math.round(innerWidth * d), H = Math.round(innerHeight * d);
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; L = layoutFor(innerWidth, innerHeight); sprites.clear(); }
  hot = [];
  g.setTransform(d, 0, 0, d, 0, 0);
  if (art && S) drawScene(innerWidth, innerHeight); else { g.fillStyle = "#0b1b33"; g.fillRect(0, 0, innerWidth, innerHeight); }
  g.setTransform(d * L.scale, 0, 0, d * L.scale, L.left * d, L.up * d);
  if (art && S) {
    drawTop(); drawLogo(); drawJackpot();
    if (play.bonus) drawFeature(); else drawPots();
    drawBottom(); drawReels();
    if (play.big) drawBigWin();
    if (ui.modal) { hot = []; PANELS[ui.modal]?.(); }
  } else if (ui.modal === "ended") { hot = []; PANELS.ended(); } else text(g, "Loading…", L.w / 2, L.h / 2, { size: L.font * 1.6, align: "center" });
}

let last = now();
function frame() {
  const t = now(), dt = Math.min(0.1, (t - last) / 1000);
  last = t;
  const moving = art && S ? moveReels(dt) : false, active = tweens.size > 0;
  for (const it of [...tweens]) { const p = Math.min(1, (t - it.from) / it.ms); it.step(p); if (p === 1) { tweens.delete(it); it.done(); } }
  // Drawn only when something moves or has changed.
  if (dirty || moving || active || play.wins || play.big || ui.modal === "jackpot") { dirty = false; draw(); }
  requestAnimationFrame(frame);
}

// ---------- Playing ----------
const at = (e) => ({ x: (e.clientX - L.left) / L.scale, y: (e.clientY - L.up) / L.scale });
const under = (e) => { const p = at(e); return hot.findLast((h) => (h.r ? Math.hypot(p.x - h.x - h.r, p.y - h.y - h.r) <= h.r : p.x >= h.x && p.x <= h.x + h.w && p.y >= h.y && p.y <= h.y + h.h)); };
canvas.addEventListener("pointerdown", (e) => { held = under(e)?.id ?? null; dirty = true; });
canvas.addEventListener("pointerup", (e) => {
  const h = under(e), hit = h && h.id === held;
  held = null; dirty = true;
  if (hit) { startSound(); if (h.id !== "spin") sounds.press(); h.fn(); }
});
canvas.addEventListener("pointercancel", () => { held = null; dirty = true; });
canvas.addEventListener("pointermove", (e) => { canvas.style.cursor = under(e) ? "pointer" : "default"; });
addEventListener("keydown", (e) => {
  if (e.code === "Escape" && !["splash", "opened", "summary", "jackpot", "ended", "loading"].includes(ui.modal)) { close(); dirty = true; }
  if (e.code !== "Space") return;
  e.preventDefault();
  // The bar must be let go and pressed again for each spin.
  if (e.repeat || spaceDown) return;
  spaceDown = true;
  if (!play.auto) spin();
});
addEventListener("keyup", (e) => { if (e.code === "Space") spaceDown = false; });
addEventListener("resize", () => { dirty = true; });

requestAnimationFrame(frame);
loadArt().then((a) => { art = a; return open(); }).catch(fail);
