// The client has no build step of its own: the page is copied to client/dist, which the static server serves.
import { cpSync, mkdirSync } from "node:fs";

mkdirSync("client/dist", { recursive: true });
cpSync("client/src", "client/dist", { recursive: true });
console.log("built the client into client/dist");
