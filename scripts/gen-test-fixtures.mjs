#!/usr/bin/env node
// Proof fixtures for the Rust integration tests (contracts/munis_tests).
// Uses the committed eligibility keys and the example credentials/policy.
//   A: alice's credential, bound to WALLET_A, pass expiry 1800000000
//   B: the same credential and policy bound to WALLET_B (same nullifier as A)
//   A renewed: A's credential and wallet again, with a later expiry
import { readFileSync, writeFileSync } from "node:fs";
import { buildInput, prove } from "./lib/prove.mjs";
import { issuerTree } from "./issuer-tree.mjs";
import { vk as toVk, proof as toProof } from "./snark-to-soroban.mjs";

export const WALLET_A = "GCL3AFJBOUJM6I5GNJZ2CAPY2SSINB7577J2TVANGEFIQJCZDXVKQ3UB";
export const WALLET_B = "GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7";
const EXPIRY = 1800000000;
const RENEWED_EXPIRY = 1810000000;

const read = (f) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url), "utf8"));
const credentials = read("circuits/examples/credentials.json");
const policy = read("circuits/examples/policy.json");
const tree = await issuerTree(credentials);
const alice = credentials.find((c) => c.id === "alice");

async function proofFor(wallet, expiry = EXPIRY) {
  const input = await buildInput({
    credential: alice,
    issuerPath: tree.credentials.alice,
    issuerRoot: tree.root,
    policy,
    wallet,
    expiry,
  });
  const { proof, publicSignals } = await prove(input);
  return { wallet, proof: toProof(proof), public_inputs: publicSignals };
}

const a = await proofFor(WALLET_A);
const b = await proofFor(WALLET_B);
const a_renewed = await proofFor(WALLET_A, RENEWED_EXPIRY);
const out = {
  vk: toVk(read("circuits/keys/verification_key.json")),
  policy_id: a.public_inputs[0],
  issuer_root: tree.root,
  expiry: EXPIRY,
  a,
  b,
  a_renewed,
  renewed_expiry: RENEWED_EXPIRY,
};
writeFileSync(
  new URL("../contracts/munis_tests/tests/data/fixtures.json", import.meta.url),
  JSON.stringify(out, null, 2) + "\n",
);
console.log("wrote contracts/munis_tests/tests/data/fixtures.json");
await globalThis.curve_bn128?.terminate();
