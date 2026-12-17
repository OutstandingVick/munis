#!/usr/bin/env node
// Make an eligibility proof for one credential.
//
//   node scripts/prove.mjs --credentials circuits/examples/credentials.json \
//     --tree circuits/examples/issuer-tree.json --policy circuits/examples/policy.json \
//     --id alice --wallet G... [--expiry <unix>] [--out circuits/build/proof-alice]
//
// Writes input.json, proof.json, public.json and the Soroban CLI arguments
// (soroban-proof.json, soroban-inputs.json) to --out.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { buildInput, prove } from "./lib/prove.mjs";
import { proof as toProof, inputs as toInputs } from "./snark-to-soroban.mjs";

const { values: a } = parseArgs({
  options: {
    credentials: { type: "string" }, tree: { type: "string" }, policy: { type: "string" },
    id: { type: "string" }, wallet: { type: "string" }, expiry: { type: "string" },
    out: { type: "string" },
  },
});
for (const k of ["credentials", "tree", "policy", "id", "wallet"]) {
  if (!a[k]) { console.error(`missing --${k}`); process.exit(2); }
}
const read = (f) => JSON.parse(readFileSync(f, "utf8"));
const credential = read(a.credentials).find((c) => c.id === a.id);
const tree = read(a.tree);
if (!credential || !tree.credentials[a.id]) throw new Error(`no credential "${a.id}"`);
const out = a.out ?? `circuits/build/proof-${a.id}`;
mkdirSync(out, { recursive: true });

const input = await buildInput({
  credential,
  issuerPath: tree.credentials[a.id],
  issuerRoot: tree.root,
  policy: read(a.policy),
  wallet: a.wallet,
  expiry: a.expiry ?? credential.credentialExpiry,
});
writeFileSync(`${out}/input.json`, JSON.stringify(input, null, 2));
const t0 = performance.now();
const { proof, publicSignals } = await prove(input);
const ms = Math.round(performance.now() - t0);
writeFileSync(`${out}/proof.json`, JSON.stringify(proof, null, 2));
writeFileSync(`${out}/public.json`, JSON.stringify(publicSignals, null, 2));
writeFileSync(`${out}/soroban-proof.json`, JSON.stringify(toProof(proof)));
writeFileSync(`${out}/soroban-inputs.json`, JSON.stringify(toInputs(publicSignals)));
console.log(`proof for ${a.id} in ${ms} ms -> ${out}`);
process.exit(0); // snarkjs keeps worker threads alive
