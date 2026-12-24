// The rules, as pages of blocks. Each section starts a page, and runs on to another where the screen is small.
import { box, C, paragraph, text, wrap } from "./draw.js";

/** ctx: { game, settings, money, stake, noRtp } */
export function sections({ game, settings, money, stake, noRtp }) {
  const pct = (x) => `${(x * 100).toFixed(2)}%`, min = game.stakes[0], max = game.stakes.at(-1), j = game.jackpot;
  const pay = (s) => [5, 4, 3].map((n) => [n, money((game.pays[s][n - 3] * stake) / game.lines.length)]);
  return [
    { title: "Symbol prizes", blocks: [
      { p: `Prizes are shown for your stake of ${money(stake)}. They change with the stake.` },
      { prizes: ["W", "P", "T", "M", "C", "A", "K", "Q", "J"].map((s) => ({ s, pays: pay(s) })) },
      { icon: "W", p: "The Pirate Flag is wild. It stands in for every symbol with a prize on this page. It never stands in for a Coin, a Collect pig or a gem." },
      { p: "Only the highest prize on each line is paid. Prizes on different lines are added together." },
    ] },
    { title: "Winning lines", blocks: [
      { p: `There are ${game.lines.length} lines, and every spin plays all of them. The stake is shared equally between the lines. You win with 3, 4 or 5 matching symbols in a row on a line, starting from the reel on the left.` },
      { lines: game.lines },
    ] },
    { title: "Coins and Collect", blocks: [
      { icon: "O", p: `Coins can land on any reel. Each one shows a cash value, from ${money(game.coins[0] * stake)} to ${money(game.coins.at(-1) * stake)} at your stake. Coins don't pay on lines.` },
      { icon: "S", p: "The Collect pig lands on the first and last reels only. When one lands, you win the total value of every Coin on the screen." },
      { p: "If a Collect pig lands on both reels, the total is paid twice. Coins pay nothing without a Collect pig." },
    ] },
    { title: "Pots and free spins", blocks: [
      { icon: "R", p: "Rubies land on reel 2 and fill the ruby pot." }, { icon: "E", p: "Emeralds land on reel 3 and fill the emerald pot." }, { icon: "B", p: "Sapphires land on reel 4 and fill the sapphire pot." },
      { p: `Each gem adds one hit to its pot. A pot opens at ${game.potHits} hits and gives you ${game.freeSpins} free spins. The pot is then empty again. Gems have no prize of their own.` },
      { p: "Each pot changes the symbols on the reels for its free spins. Ruby: more Pirate Flags. Emerald: more Coins and Collect pigs. Sapphire: no Q or J, and fewer K." },
      { p: "Free spins are played at the stake that opened the pot. Gems don't land during free spins. If two pots open together, their free spins are played one after the other." },
      { p: "Every stake has its own three pots. If you change your stake, you see the pots for the new stake. The others keep their hits." },
    ] },
    { title: "Golden Boar jackpot", blocks: [
      { icon: "G", p: "Any spin can win the jackpot. If you win it, five Golden Boars land across the middle row and the whole jackpot is paid. Golden Boars only appear when the jackpot is won." },
      { p: `The jackpot is decided by a separate random draw at the start of each paid spin. The chance is 1 in ${j.oneInAtOne.toLocaleString("en-GB")} for each ${money(100)} staked. A higher stake has a higher chance, in proportion. The chance doesn't change as the jackpot grows.` },
      { p: `${pct(j.contribution).replace(".00", "")} of every stake is added to the jackpot, as part of the stake and not an extra charge. All players using the same currency share one jackpot.` },
      { p: `The jackpot starts at ${money(j.seed)} and can grow to ${money(j.ceiling)}. Anything above that goes towards the next jackpot. If two players win at almost the same time, the first is paid the jackpot and the second is paid the new one.` },
      { p: "A jackpot spin pays the jackpot only. It can't be won during free spins." },
    ] },
    { title: "Return to player and limits", blocks: [
      ...(noRtp ? [] : [{ p: `The theoretical return to player (RTP) is ${pct(game.rtp.total)}. This is made up of ${pct(game.rtp.total - game.rtp.jackpot)} from the game and ${pct(game.rtp.jackpot)} from the jackpot. RTP is an average over a very large number of spins.` }]),
      { p: `Stakes are from ${money(min)} to ${money(max)} a spin.` },
      { p: `The most a spin and its free spins can win is ${game.maxWinX.toLocaleString("en-GB")} times the stake. Free spins end if this is reached. The jackpot is paid on top of this limit.` },
      { p: "Every result is random. Earlier spins don't affect the reels." },
      { p: "If you lose your connection, the spin still finishes and any win is added to your balance. Free spins carry on from where they stopped when you open the game again." },
      { p: "A malfunction voids all pays and plays." },
    ] },
    { title: "Controls", blocks: [
      { p: "Spin: plays one spin at the stake shown. You can also press the space bar." },
      { p: "Stake: opens the list of stakes. Choose one to use it for your next spin." },
      ...(settings.autoSpins.length ? [{ p: `Auto: plays up to ${settings.autoSpins.at(-1)} spins in a row, one after another. You choose how many spins and how much you're willing to lose. Press Stop to end it at any time. It also ends when a pot opens, the jackpot is won or your balance is too low.` }] : []),
      { p: "Speaker: turns the sound on or off. House: leaves the game. i: opens these rules." },
      { p: "Net position: how much you're up or down since this session began." },
      { p: "This is a fictional game made for demonstrations. No real money can be won or lost." },
    ] },
  ];
}

const pad = (m) => m.font * 0.6;
const columns = (block, w, m) => (block.prizes ? (w > 640 ? 5 : 3) : w > 640 ? 7 : w > 500 ? 7 : 4);
function height(g, b, w, m) {
  if (b.prizes) return Math.ceil(b.prizes.length / columns(b, w, m)) * m.font * 6.3;
  if (b.lines) return Math.ceil(b.lines.length / columns(b, w, m)) * m.font * 4.5;
  const size = m.font, icon = b.icon ? m.font * 2.6 : 0, lines = wrap(g, b.p, w - (icon ? icon + pad(m) : 0), size).length;
  return Math.max(icon, lines * size * 1.38);
}

/** The pages for this room: [{ title, blocks: [{ b, y }] }]. */
export function paginate(g, list, w, h, m) {
  const pages = [];
  for (const s of list) {
    let page = null, y = 0;
    for (const b of s.blocks) {
      const tall = height(g, b, w, m);
      if (!page || (y + tall > h && page.blocks.length)) { pages.push((page = { title: s.title, blocks: [] })); y = 0; }
      page.blocks.push({ b, y, tall });
      y += tall + pad(m);
    }
  }
  return pages;
}

export function drawBlock(g, b, x, y, w, m, symbol) {
  if (b.prizes) {
    const n = columns(b, w, m), cw = w / n, ch = m.font * 6.3, art = Math.min(m.font * 4, cw * 0.46);
    b.prizes.forEach(({ s, pays }, i) => {
      const cx = x + (i % n) * cw, cy = y + Math.floor(i / n) * ch;
      box(g, cx + 3, cy + 3, cw - 6, ch - 6, 8, "rgba(255,255,255,.07)");
      symbol(g, s, cx + 6, cy + (ch - art) / 2, art, art);
      pays.forEach(([count, amount], k) => {
        const ty = cy + ch / 2 + (k - 1) * m.font * 1.5, left = cx + art + 10, room = cw - art - 18;
        text(g, count, left, ty, { size: m.font * 0.95, color: C.gold, weight: 700 });
        text(g, amount, left + room, ty, { size: m.font * 0.95, align: "right", max: room - m.font * 0.9, weight: 700 });
      });
    });
    return;
  }
  if (b.lines) {
    const n = columns(b, w, m), cw = w / n, ch = m.font * 4.5, cell = Math.min((cw - m.font * 2.4) / 5, (ch - 10) / 3);
    b.lines.forEach((rows, i) => {
      const cx = x + (i % n) * cw + m.font * 1.8, cy = y + Math.floor(i / n) * ch + 4;
      text(g, i + 1, cx - 5, cy + cell * 1.5, { size: m.font * 0.9, align: "right", color: C.gold, weight: 700 });
      for (let c = 0; c < 5; c++) for (let r = 0; r < 3; r++) box(g, cx + c * cell + 1, cy + r * cell + 1, cell - 2, cell - 2, 2, rows[c] === r ? C.gold : "rgba(255,255,255,.16)");
    });
    return;
  }
  const icon = b.icon ? m.font * 2.6 : 0;
  if (icon) symbol(g, b.icon, x, y, icon, icon);
  const width = w - (icon ? icon + pad(m) : 0), tall = wrap(g, b.p, width, m.font).length * m.font * 1.38;
  paragraph(g, b.p, x + (icon ? icon + pad(m) : 0), y + Math.max(0, (icon - tall) / 2), width, { size: m.font });
}
