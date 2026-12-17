// Build the eligibility circuit input and produce a Groth16 proof.
import * as snarkjs from "snarkjs";
import { fileURLToPath } from "node:url";
import { poseidon, walletHash } from "./hash.mjs";
import { jurisdictionTree, nullifier } from "./credential.mjs";

const keys = (f) => fileURLToPath(new URL(`../../circuits/keys/${f}`, import.meta.url));
export const WASM = keys("eligibility.wasm");
export const ZKEY = keys("eligibility.zkey");

/**
 * credential: { birthYear, jurisdiction, tier, credentialExpiry, credentialSecret }
 * issuerPath: { pathElements, pathIndices } and issuerRoot from scripts/issuer-tree.mjs
 * policy:     { maxBirthYear, jurisdictions, minTier }
 * wallet:     G... or C... address that will call `prove`
 * expiry:     requested pass expiry (unix seconds), <= credentialExpiry
 */
export async function buildInput({ credential, issuerPath, issuerRoot, policy, wallet, expiry }) {
  const jTree = await jurisdictionTree(policy.jurisdictions);
  const jIndex = policy.jurisdictions.findIndex((j) => BigInt(j) === BigInt(credential.jurisdiction));
  // Not in the set: use slot 0's path; the circuit will reject it. Lets tests try.
  const jPath = jTree.path(jIndex >= 0 ? jIndex : 0);
  const pid = await poseidon([policy.maxBirthYear, jTree.root, policy.minTier]);
  const s = (x) => String(x);
  return {
    policyId: s(pid),
    walletHash: s(await walletHash(wallet)),
    nullifier: s(await nullifier(credential.credentialSecret, pid)),
    expiry: s(expiry),
    issuerRoot: s(issuerRoot),
    birthYear: s(credential.birthYear),
    jurisdiction: s(credential.jurisdiction),
    tier: s(credential.tier),
    credentialExpiry: s(credential.credentialExpiry),
    credentialSecret: s(credential.credentialSecret),
    maxBirthYear: s(policy.maxBirthYear),
    jurisdictionSetRoot: s(jTree.root),
    minTier: s(policy.minTier),
    issuerPathElements: issuerPath.pathElements.map(s),
    issuerPathIndices: issuerPath.pathIndices.map(s),
    jurisdictionPathElements: jPath.pathElements,
    jurisdictionPathIndices: jPath.pathIndices.map(s),
  };
}

/** Returns { proof, publicSignals }. Throws if the witness violates a constraint. */
export async function prove(input) {
  return snarkjs.groth16.fullProve(input, WASM, ZKEY);
}

export async function verify(vk, publicSignals, proof) {
  return snarkjs.groth16.verify(vk, publicSignals, proof);
}
