# Treasure Pigs

A fictional slot game made for certify.games demos. No real money.

```bash
npm start                  # http://localhost:8337/?jurisdiction=UKGC
npm run start:test-menu    # the same, with the test menu for addresses that say tilt=1
```

Nothing needs installing or building first. `PORT` changes the port.

- `engine/`: the maths, with its own `certify.json` for simulations. 5 reels, 3 rows, 20 lines, coins and Collect, three pots of free spins and a progressive jackpot. RTP 96.00%, of which 1.50% is the jackpot. `test/exact.mjs` works it out exactly.
- `server/`: the game server. It decides every round, and keeps balances, pots, unfinished free spins and the jackpot in memory. It serves the client too.
- `client/`: the game page, drawn on a canvas. `npm run build` copies it to `client/dist`.
- `certify.json`: how certify.games builds, serves and tests the game in a cloud run.

## The address

| | |
|---|---|
| `jurisdiction=` | `UKGC`, `MGA`, `US-NJ` or `US-PA`. Sets the currency and auto-spin, which Great Britain doesn't have. |
| `api=` | The game server, if it isn't at the same address |
| `tilt=1` | The test menu, if the server was started with it. The player then has a jackpot pool of their own. |
| `faults=` | Things done wrong on purpose, separated by commas: `auto_spin`, `fast_spins`, `small_wins`, `no_clock`, `no_rtp`, `wrong_line`, `balance`, `cut_off` |

## Tests

- `node -e "import('./test/exact.mjs').then((m) => console.log(m.exact().rtp))"` works out the RTP exactly.
- `node test/play.mjs [folder]` plays every feature in a browser at three sizes, and keeps pictures if you name a folder. It needs Playwright installed.
