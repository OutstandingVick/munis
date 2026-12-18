// Produce a Groth16 proof in Node (keys from circuits/keys).
import * as snarkjs from "snarkjs";
import { fileURLToPath } from "node:url";

const keys = (f) => fileURLToPath(new URL(`../../circuits/keys/${f}`, import.meta.url));
export const WASM = keys("eligibility.wasm");
export const ZKEY = keys("eligibility.zkey");

export { buildInput } from "./input.mjs";

/** Returns { proof, publicSignals }. Throws if the witness violates a constraint. */
export async function prove(input) {
  return snarkjs.groth16.fullProve(input, WASM, ZKEY);
}

export async function verify(vk, publicSignals, proof) {
  return snarkjs.groth16.verify(vk, publicSignals, proof);
}
