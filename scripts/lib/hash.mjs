// Hashes shared by the circuit, the issuer, the browser app and the contracts.
// Poseidon is poseidon-lite (circomlib-compatible, runs in Node and the browser).
// Rust twin: contracts/munis_shared/src/lib.rs. Parity: scripts/gen-parity-vectors.mjs checks
// poseidon-lite against circomlibjs and writes vectors for contracts/munis_shared/tests/parity.rs.
import { poseidon1, poseidon2, poseidon3, poseidon4, poseidon5 } from "poseidon-lite";
import { StrKey } from "@stellar/stellar-sdk";

const BY_ARITY = [undefined, poseidon1, poseidon2, poseidon3, poseidon4, poseidon5];

/** circomlib Poseidon over BN254 for 1 to 5 inputs. Returns a bigint. */
export async function poseidon(inputs) {
  const f = BY_ARITY[inputs.length];
  if (!f) throw new Error(`poseidon supports 1 to 5 inputs, got ${inputs.length}`);
  return f(inputs.map((x) => BigInt(x)));
}

/** 32-byte payload of a G... account or C... contract address. */
export function addressPayload(address) {
  if (StrKey.isValidEd25519PublicKey(address)) return StrKey.decodeEd25519PublicKey(address);
  if (StrKey.isValidContract(address)) return StrKey.decodeContract(address);
  throw new Error(`unsupported address (G... or C... only): ${address}`);
}

const toBig = (bytes) => BigInt("0x" + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(""));

/**
 * walletHash = Poseidon(addr_hi, addr_lo), where the 32-byte payload is split into two
 * 16-byte big-endian halves so each fits in the BN254 scalar field.
 */
export async function walletHash(address) {
  const b = addressPayload(address);
  return poseidon([toBig(b.subarray(0, 16)), toBig(b.subarray(16, 32))]);
}
