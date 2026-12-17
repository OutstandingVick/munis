// Credential, policy and nullifier hashes. Must match circuits/eligibility.circom.
import { poseidon } from "./hash.mjs";
import { buildTree } from "./merkle.mjs";

export const ISSUER_DEPTH = 16;
export const JURISDICTION_DEPTH = 8;

/** leaf = Poseidon(birthYear, jurisdiction, tier, credentialExpiry, Poseidon(secret)) */
export async function credentialLeaf(c) {
  const secretHash = c.secretHash ?? (await poseidon([c.credentialSecret]));
  return poseidon([c.birthYear, c.jurisdiction, c.tier, c.credentialExpiry, secretHash]);
}

/** Policy: { maxBirthYear, jurisdictions: number[], minTier } */
export async function jurisdictionTree(jurisdictions) {
  const leaves = await Promise.all(jurisdictions.map((j) => poseidon([j])));
  return buildTree(leaves, JURISDICTION_DEPTH);
}

export async function policyId(policy) {
  const { root } = await jurisdictionTree(policy.jurisdictions);
  return poseidon([policy.maxBirthYear, root, policy.minTier]);
}

export async function nullifier(credentialSecret, policyIdValue) {
  return poseidon([credentialSecret, policyIdValue]);
}
