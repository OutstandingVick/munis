#!/usr/bin/env bash
# Compile the eligibility circuit and run its Groth16 trusted setup.
#
# WARNING: this is a LOCAL, ONE-CONTRIBUTOR setup (Powers of Tau + one phase 2
# contribution, all on this machine). Whoever ran it could forge proofs. Fine for a
# hackathon demo on testnet, not for production, which needs a public multi-party
# Powers of Tau and a multi-party phase 2.
#
# Outputs (committed, so everyone proves against the deployed verifying key):
#   circuits/keys/eligibility.zkey, eligibility.wasm (witness generator), verification_key.json
# Build artifacts (gitignored): circuits/build/
set -euo pipefail
cd "$(dirname "$0")/.."
B=circuits/build
K=circuits/keys
POWER=15 # 2^15 = 32768 constraints; the circuit has ~15.6k
mkdir -p "$B" "$K"

./scripts/build-circuit.sh

rand() { head -c 32 /dev/urandom | xxd -p -c 64; }
if [ ! -f "$B/pot${POWER}_final.ptau" ]; then
  snarkjs powersoftau new bn128 $POWER "$B/pot_0.ptau" >/dev/null
  snarkjs powersoftau contribute "$B/pot_0.ptau" "$B/pot_1.ptau" --name="munis local" -e="$(rand)" >/dev/null
  snarkjs powersoftau prepare phase2 "$B/pot_1.ptau" "$B/pot${POWER}_final.ptau" >/dev/null
fi
snarkjs groth16 setup "$B/eligibility.r1cs" "$B/pot${POWER}_final.ptau" "$B/eligibility_0.zkey" >/dev/null
snarkjs zkey contribute "$B/eligibility_0.zkey" "$K/eligibility.zkey" --name="munis phase2" -e="$(rand)" >/dev/null
snarkjs zkey verify "$B/eligibility.r1cs" "$B/pot${POWER}_final.ptau" "$K/eligibility.zkey" >/dev/null
snarkjs zkey export verificationkey "$K/eligibility.zkey" "$K/verification_key.json" >/dev/null
cp circuits/build/eligibility_js/eligibility.wasm "$K/eligibility.wasm"
echo "setup done: $K/eligibility.{zkey,wasm}, $K/verification_key.json"
