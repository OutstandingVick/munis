#!/usr/bin/env node
// Convert snarkjs Groth16 JSON (verification_key.json, proof.json, public.json)
// into the JSON argument format stellar-cli expects for munis-verifier.
//
//   node scripts/snark-to-soroban.mjs vk    <verification_key.json>
//   node scripts/snark-to-soroban.mjs proof <proof.json>
//   node scripts/snark-to-soroban.mjs inputs <public.json>
//
// Encoding: scripts/lib/encode.mjs.
import { readFileSync } from "node:fs";

import { vk, proof, inputs } from "./lib/encode.mjs";
export { g1, g2, fr, vk, proof, inputs } from "./lib/encode.mjs";

if (import.meta.url === `file://${process.argv[1]}`) {
  const [kind, file] = process.argv.slice(2);
  const conv = { vk, proof, inputs }[kind];
  if (!conv || !file) {
    console.error("usage: snark-to-soroban.mjs <vk|proof|inputs> <file.json>");
    process.exit(2);
  }
  process.stdout.write(JSON.stringify(conv(JSON.parse(readFileSync(file, "utf8")))));
}
