// Plays the game in a browser at three sizes: every feature, every panel. Fails if anything goes wrong on the way.
//   node test/play.mjs [folder for pictures]
// Needs Playwright, which the certify.games server has.
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const PORT = 8391, URL_ = `http://localhost:${PORT}/`, out = process.argv[2] || "";
if (out) mkdirSync(out, { recursive: true });
const server = spawn(process.execPath, [fileURLToPath(new URL("../server/server.mjs", import.meta.url)), "--test-menu"], { env: { ...process.env, PORT: String(PORT) }, stdio: ["ignore", "ignore", "inherit"] });
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const problems = [];
const check = (ok, what) => { if (!ok) problems.push(what); };

async function play(browser, name, width, height, market) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  const bad = (what) => problems.push(`${name}: ${what}`);
  page.on("pageerror", (e) => bad(e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/favicon/.test(m.location().url)) bad(m.text()); });
  // The controls are only pixels, so this test's copy of the client also says where they are.
  await page.route("**/main.js", async (r) => { const res = await r.fetch(); await r.fulfill({ response: res, body: `${await res.text()}\nwindow.__test = { hot: () => hot.map(({ id, x, y, w, h }) => ({ id, x: L.left + (x + w / 2) * L.scale, y: L.up + (y + h / 2) * L.scale })), ui, play, pages: () => pages.length };` }); });
  await page.goto(`${URL_}?jurisdiction=${market}&tilt=1`);
  await page.waitForFunction(() => window.__certify?.ready && window.__test);
  const shot = async (what) => { if (out) { await pause(60); await page.screenshot({ path: `${out}/${name}-${what}.png` }); } };
  const find = (id) => page.evaluate((i) => window.__test.hot().find((h) => h.id === i), id);
  const click = async (id) => {
    for (let i = 0; i < 300; i++) { const h = await find(id); if (h) { await page.mouse.click(h.x, h.y); await pause(80); return; } await pause(50); }
    throw new Error(`${name}: nothing to press called ${id}`);
  };
  const state = () => page.evaluate(() => { const { play: p, ui: u } = window.__test; return { busy: p.busy, modal: u.modal, page: u.page, balance: p.balance, net: p.net, win: p.win, stake: p.stake, big: !!p.big, auto: p.auto?.left ?? null, bonus: p.bonus, flying: p.flying.length, pots: p.pots }; });
  const until = async (what, test, ms = 20_000) => { const end = Date.now() + ms; for (;;) { const s = await state(); if (test(s)) return s; if (Date.now() > end) throw new Error(`${name}: waited too long for ${what}: ${JSON.stringify(s)}`); await pause(30); } };
  const idle = () => until("the round to end", (s) => !s.busy && !s.modal);
  const bring = async (what) => { await idle(); await click("test"); if (what === "win") await shot("test-menu"); await click(`force-${what}`); await until("the menu to close", (s) => !s.modal); await click("spin"); };

  await pause(150); await shot("splash");
  await click("play"); await shot("idle");
  for (const m of ["safer", "exit"]) { await click(m); await shot(m); await page.keyboard.press("Escape"); await pause(60); }
  await click("info"); await pause(80);
  const pages = await page.evaluate(() => window.__test.pages());
  for (let i = 0; i < pages; i++) { await shot(`rules-${i + 1}`); if (i < pages - 1) await click("next"); }
  check((await state()).page === pages - 1, `${name}: the rules' last page`);
  await click("close");
  await click("stake"); await shot("stake"); await click("stake-200");
  check((await state()).stake === 200, `${name}: the stake`);

  const before = await state();
  await bring("win"); await pause(500); await shot("spinning");
  check(!(await find("spin")), `${name}: Spin can't be pressed during a spin`);
  await until("the win", (s) => s.win > 0); check((await state()).big, `${name}: Big Win shows`); await pause(700); await shot("win");
  const after = await idle(); await pause(1500); await shot("win-line");
  check(after.balance === before.balance - 200 + after.win, `${name}: balance after a win`);
  // Big Win: only for more than the stake. A spin's answer is changed to pay the stake exactly, then a penny more.
  for (const over of [0, 1]) {
    await page.route("**/api/spin", async (r) => { const res = await r.fetch(), b = await res.json(), win = b.totalBet + over; await r.fulfill({ response: res, json: { ...b, balance: b.balance - b.totalWin + win, totalWin: win, lines: [], collected: 0, opened: [] } }); }, { times: 1 });
    await bring("win"); // (a forced win never opens a pot)
    let big = false;
    await until("the spin to start", (s) => s.busy); await until("the changed spin to end", (s) => { big ||= s.big; return !s.busy; });
    check((await state()).win === 200 + over, `${name}: the changed win`);
    check(big === (over > 0), `${name}: Big Win for ${over ? "a penny over" : "exactly"} the stake: ${big}`);
  }
  await bring("collect"); await until("coins to fly", (s) => s.flying > 0); await pause(150); await shot("collect"); await idle(); await shot("collected");
  await bring("ruby"); await until("the pot to open", (s) => s.modal === "opened"); await shot("pot-opens"); await click("ok");
  await until("free spins", (s) => s.bonus?.left < 8); await shot("free-spins");
  if (name === "desktop") { // a reload carries on with the same round
    await page.reload(); await page.waitForFunction(() => window.__certify?.ready && window.__test);
    await click("play"); await until("the free spins to carry on", (s) => s.modal === "opened"); await shot("resumed"); await click("ok");
  }
  await until("the summary", (s) => s.modal === "summary", 60_000); await shot("summary"); await click("ok");
  const end = await idle();
  check(end.pots[200].ruby === 0, `${name}: the ruby pot is empty again (${end.pots[200].ruby})`);
  await bring("jackpot"); await pause(3400); await shot("boars"); await until("the jackpot", (s) => s.modal === "jackpot"); await pause(3200); await shot("jackpot"); await click("ok");
  const rich = await idle(); check(rich.net === rich.balance - 100_000, `${name}: net position matches the balance`);
  if (market !== "UKGC") {
    await click("auto"); await shot("auto"); await click("count-10"); await click("limit-10000"); await click("start-auto");
    await until("auto-spin", (s) => s.auto !== null && s.auto <= 8); await shot("auto-running"); await click("spin");
    check((await state()).auto === null, `${name}: Stop ends auto-spin`); await idle();
  } else check(!(await find("auto")), `${name}: no auto-spin in Great Britain`);
  // Faster than the shortest cycle: the second press does nothing.
  await click("spin"); const once = await state(); await page.keyboard.press("Space"); await pause(100);
  check((await state()).net === once.net, `${name}: a second press during a spin`);
  await idle();
  await page.close();
}

/** Every fault at once, in Great Britain: each one shows. */
async function broken(browser) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.route("**/main.js", async (r) => { const res = await r.fetch(); await r.fulfill({ response: res, body: `${await res.text()}\nwindow.__test = { hot: () => hot.map((h) => h.id), ui, play, spin };` }); });
  await page.goto(`${URL_}?jurisdiction=UKGC&tilt=1&faults=auto_spin,fast_spins,small_wins,no_clock,no_rtp,wrong_line,balance,cut_off`);
  await page.waitForFunction(() => window.__certify?.ready && window.__test);
  await page.keyboard.press("Tab");
  const button = { x: 640, y: 720 * 0.8 + 28 };
  await page.mouse.click(button.x, button.y); await pause(200);
  if (out) await page.screenshot({ path: `${out}/faults.png` });
  check((await page.evaluate(() => window.__test.hot())).includes("auto"), "faults: auto-spin in Great Britain");
  check((await page.evaluate(() => window.__test.play.balance)) === 100_001, "faults: the balance is a penny out");
  const session = await page.evaluate(() => window.__certify.session);
  await fetch(`${URL_}api/force`, { method: "POST", body: JSON.stringify({ session, outcome: "collect" }) });
  await page.evaluate(() => window.__test.spin()); await pause(1500);
  if (out) await page.screenshot({ path: `${out}/faults-win.png` });
  await page.close();
}

let browser;
try {
  for (let i = 0; ; i++) { try { if ((await fetch(`${URL_}health`)).ok) break; } catch { if (i > 50) throw new Error("the server didn't start"); } await pause(100); }
  browser = await chromium.launch();
  const runs = await Promise.allSettled([play(browser, "desktop", 1280, 720, "MGA"), play(browser, "portrait", 390, 844, "UKGC"), play(browser, "landscape", 844, 390, "US-NJ"), broken(browser)]);
  for (const r of runs) if (r.status === "rejected") problems.push(r.reason.message);
} finally { await browser?.close(); server.kill(); }
if (problems.length) { console.error(problems.join("\n")); process.exit(1); }
console.log("treasure-pigs in a browser: ok");
