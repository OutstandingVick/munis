#!/usr/bin/env node
// Convert snarkjs Groth16 JSON (verification_key.json, proof.json, public.json)
// into the JSON argument format stellar-cli expects for munis-verifier.
//
//   node scripts/snark-to-soroban.mjs vk    <verification_key.json>
//   node scripts/snark-to-soroban.mjs proof <proof.json>
//   node scripts/snark-to-soroban.mjs inputs <public.json>
//
// Encoding (Soroban BN254): G1 = x||y, 32-byte big-endian each (64 bytes).
// G2 = x.c1||x.c0||y.c1||y.c0 (128 bytes); snarkjs lists Fq2 as [c0, c1].
// Fr public inputs are U256, passed as decimal strings.
import { readFileSync } from "node:fs";

const P = 21888242871839275222246405745257275088696311752581622583356294213208582958583n; // BN254 base field
const R = 21888242871839275222246405745257275088548364400416034343698204186575808495617n; // BN254 scalar field

const fq = (s) => {
  const n = BigInt(s);
  if (n < 0n || n >= P) throw new Error(`not a canonical Fq element: ${s}`);
  return n.toString(16).padStart(64, "0");
};
export const g1 = (p) => {
  if (BigInt(p[2]) !== 1n) throw new Error("G1 point must be affine (z = 1)");
  return fq(p[0]) + fq(p[1]);
};
export const g2 = (p) => {
  if (BigInt(p[2][0]) !== 1n || BigInt(p[2][1]) !== 0n) throw new Error("G2 point must be affine");
  return fq(p[0][1]) + fq(p[0][0]) + fq(p[1][1]) + fq(p[1][0]);
};
export const fr = (s) => {
  const n = BigInt(s);
  if (n < 0n || n >= R) throw new Error(`public input out of field: ${s}`);
  return n.toString();
};

export const vk = (j) => ({
  alpha: g1(j.vk_alpha_1),
  beta: g2(j.vk_beta_2),
  gamma: g2(j.vk_gamma_2),
  delta: g2(j.vk_delta_2),
  ic: j.IC.map(g1),
});
export const proof = (j) => ({ a: g1(j.pi_a), b: g2(j.pi_b), c: g1(j.pi_c) });
export const inputs = (j) => j.map(fr);

if (import.meta.url === `file://${process.argv[1]}`) {
  const [kind, file] = process.argv.slice(2);
  const conv = { vk, proof, inputs }[kind];
  if (!conv || !file) {
    console.error("usage: snark-to-soroban.mjs <vk|proof|inputs> <file.json>");
    process.exit(2);
  }
  process.stdout.write(JSON.stringify(conv(JSON.parse(readFileSync(file, "utf8")))));
}
