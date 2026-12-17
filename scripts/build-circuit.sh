#!/usr/bin/env bash
# Compile circuits/eligibility.circom to circuits/build (r1cs, wasm witness generator, sym).
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p circuits/build
circom circuits/eligibility.circom --r1cs --wasm --sym -l node_modules -o circuits/build | grep -E "constraints|public inputs|private inputs"
