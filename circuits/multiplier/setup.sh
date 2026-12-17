#!/usr/bin/env bash
# Compile the test circuit, run a small local Groth16 setup and produce a proof.
# Outputs go to circuits/multiplier/build (gitignored) and the fixture used by
# the Rust tests is copied to contracts/munis_verifier/tests/data.
# NOTE: the Powers of Tau here is a single-contributor local ceremony: fine for a
# test circuit, not a trusted setup.
set -euo pipefail
cd "$(dirname "$0")"
B=build
mkdir -p "$B"
circom multiplier.circom --r1cs --wasm -o "$B"
snarkjs powersoftau new bn128 8 "$B/pot_0.ptau" -v >/dev/null
snarkjs powersoftau contribute "$B/pot_0.ptau" "$B/pot_1.ptau" --name=munis -e="$(head -c 32 /dev/urandom | xxd -p)" >/dev/null
snarkjs powersoftau prepare phase2 "$B/pot_1.ptau" "$B/pot_final.ptau" >/dev/null
snarkjs groth16 setup "$B/multiplier.r1cs" "$B/pot_final.ptau" "$B/multiplier_0.zkey" >/dev/null
snarkjs zkey contribute "$B/multiplier_0.zkey" "$B/multiplier.zkey" --name=munis -e="$(head -c 32 /dev/urandom | xxd -p)" >/dev/null
snarkjs zkey export verificationkey "$B/multiplier.zkey" "$B/verification_key.json"
snarkjs groth16 fullprove input.json "$B/multiplier_js/multiplier.wasm" "$B/multiplier.zkey" "$B/proof.json" "$B/public.json"
snarkjs groth16 verify "$B/verification_key.json" "$B/public.json" "$B/proof.json"
OUT=../../contracts/munis_verifier/tests/data/multiplier
cp "$B/verification_key.json" "$B/proof.json" "$B/public.json" "$OUT/"
echo "fixture written to $OUT"
