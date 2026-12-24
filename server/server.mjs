// Treasure Pigs game server. It also serves the client, so the whole game is at one address:
//   npm start                 http://localhost:8337/?jurisdiction=UKGC (or MGA, US-NJ, US-PA)
//   npm run start:test-menu   the same, with the test menu for addresses that say tilt=1
// PORT (default 8337). FORCE_TOOL=1 is the same as --test-menu. GET /health answers "ok" once it's listening.
import { createServer } from "node:http";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { rng } from "../engine/rng.mjs";
import { createTable } from "./table.mjs";

const forceTool = process.env.FORCE_TOOL === "1" || process.argv.includes("--test-menu");
const table = createTable({ rng, forceTool });
const port = Number(process.env.PORT || 8337);
const CLIENT = fileURLToPath(new URL("../client/src", import.meta.url));
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml" };
const CALLS = { "/api/session": table.session, "/api/spin": table.spin, "/api/free-spin": table.freeSpin, "/api/jackpot": table.jackpot, "/api/force": table.force };

const body = (req) => new Promise((done, fail) => {
  let text = "";
  req.on("data", (c) => { text += c; if (text.length > 10_000) { fail(Object.assign(new Error("Too large."), { status: 413 })); req.destroy(); } });
  req.on("end", () => { try { const v = JSON.parse(text || "{}"); done(v && typeof v === "object" ? v : {}); } catch { fail(Object.assign(new Error("Not JSON."), { status: 400 })); } });
  req.on("error", fail);
});

createServer(async (req, res) => {
  const { pathname } = new URL(req.url, "http://localhost");
  res.setHeader("access-control-allow-origin", "*");
  res.setHeader("access-control-allow-headers", "content-type, x-game-ticket");
  if (req.method === "OPTIONS") return res.end();
  if (pathname === "/health") return res.end("ok");
  if (req.method === "POST" && Object.hasOwn(CALLS, pathname)) {
    let out;
    try { out = CALLS[pathname](await body(req)); } catch (e) {
      res.statusCode = e.status || 500;
      if (!e.status) console.error(e);
      out = { error: e.status ? e.message : "Something went wrong. Please try again." };
    }
    res.setHeader("content-type", "application/json");
    res.setHeader("cache-control", "no-store");
    return res.end(JSON.stringify(out));
  }
  const file = normalize(join(CLIENT, pathname === "/" ? "index.html" : decodeURIComponent(pathname)));
  if (req.method === "GET" && file.startsWith(CLIENT + sep) && TYPES[extname(file)] && existsSync(file)) {
    res.setHeader("content-type", TYPES[extname(file)]);
    res.setHeader("cache-control", "no-cache");
    return res.end(await readFile(file));
  }
  res.statusCode = 404;
  res.end();
}).listen(port, "127.0.0.1", () => console.log(`Treasure Pigs: http://localhost:${port}/?jurisdiction=UKGC${forceTool ? "&tilt=1 (with the test menu)" : ""}`));
