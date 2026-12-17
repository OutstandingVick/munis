// Hashes shared by the circuit, the issuer tooling and the contracts.
// Rust twin: contracts/munis_shared/src/lib.rs. Parity is tested in
// contracts/munis_shared/tests/parity.rs against vectors from scripts/gen-parity-vectors.mjs.
import { buildPoseidon } from "circomlibjs";
import { StrKey } from "@stellar/stellar-sdk";

let _poseidon;
async function getPoseidon() {
  _poseidon ??= await buildPoseidon();
  return _poseidon;
}

/** circomlib Poseidon over BN254, inputs as bigint/number/string. Returns a bigint. */
export async function poseidon(inputs) {
  const p = await getPoseidon();
  return p.F.toObject(p(inputs.map((x) => BigInt(x))));
}

/** 32-byte payload of a G... account or C... contract address. */
export function addressPayload(address) {
  if (StrKey.isValidEd25519PublicKey(address)) return StrKey.decodeEd25519PublicKey(address);
  if (StrKey.isValidContract(address)) return StrKey.decodeContract(address);
  throw new Error(`unsupported address (G... or C... only): ${address}`);
}

const toBig = (bytes) => BigInt("0x" + Buffer.from(bytes).toString("hex"));

/**
 * walletHash = Poseidon(addr_hi, addr_lo), where the 32-byte payload is split into two
 * 16-byte big-endian halves so each fits in the BN254 scalar field.
 */
export async function walletHash(address) {
  const b = addressPayload(address);
  return poseidon([toBig(b.subarray(0, 16)), toBig(b.subarray(16, 32))]);
}
