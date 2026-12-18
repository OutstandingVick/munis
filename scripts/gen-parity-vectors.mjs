#!/usr/bin/env node
// Write Poseidon and walletHash test vectors computed with circomlibjs, for the
// Rust parity test in contracts/munis_shared/tests/parity.rs.
import { writeFileSync } from "node:fs";
import { buildPoseidon } from "circomlibjs";
import { poseidon, walletHash } from "./lib/hash.mjs";

// Reference implementation: circomlib's own JS Poseidon.
const ref = await buildPoseidon();
const refHash = (xs) => ref.F.toObject(ref(xs));

const R = 21888242871839275222246405745257275088548364400416034343698204186575808495617n;
const inputSets = [
  [0n], [1n], [R - 1n],
  [1n, 2n], [0n, 0n], [123456789n, R - 2n],
  [1n, 2n, 3n, 4n], [1990n, 566n, 2n, 1798761600n],
  [1n, 2n, 3n, 4n, 5n],
];
const addresses = [
  "GCL3AFJBOUJM6I5GNJZ2CAPY2SSINB7577J2TVANGEFIQJCZDXVKQ3UB", // munis-deployer
  "GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7",
  "CCNSXQS3DTE5I7XFY6D4SWXRYCNHNL6NFZNKMV4BAS2MR7NUENBWG2GH", // munis-verifier
  "CDR462AZT6U6BRSMKCNFP3NCUBNB74LKNZ4DVTBCRWBQTD7SW4HA22J7", // MTB token
];

const out = {
  poseidon: await Promise.all(
    inputSets.map(async (inputs) => {
      const h = await poseidon(inputs);
      if (h !== refHash(inputs)) throw new Error(`poseidon-lite != circomlibjs for ${inputs}`);
      return { inputs: inputs.map(String), hash: String(h) };
    }),
  ),
  wallet_hash: await Promise.all(
    addresses.map(async (address) => ({ address, hash: String(await walletHash(address)) })),
  ),
};
const file = new URL("../contracts/munis_shared/tests/data/parity.json", import.meta.url);
writeFileSync(file, JSON.stringify(out, null, 2) + "\n");
console.log(`wrote ${out.poseidon.length} poseidon and ${out.wallet_hash.length} walletHash vectors`);
