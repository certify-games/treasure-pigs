// The game server's random numbers: Node's cryptographic generator (crypto.randomInt, uniform, no modulo bias).
// Simulations on certify.games give the engine their own seeded generator instead (the same int(max) interface).
import { randomInt } from "node:crypto";

export const rng = { int: (max) => randomInt(max) };
