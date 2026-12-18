#!/usr/bin/env bash
# Deploy the full Munis stack to testnet and wire it up:
#   munis_registry (with the eligibility verifying key; Groth16 is verified inside it)
#   OZ compliance + OZ RWA token "Munis Demo T-Bill" (MTB), identity verifier = Munis
#   munis_identity_verifier (registry + example policy)
#   demo_pool, approved by the issuer
# Registers the issuer and the example policy. The issuer is the token manager, so it can mint demo MTB. The issuer root is published by `npm run demo`.
# Writes deployments/<network>.json for the demo and the frontend. Re-run to redeploy (~2 min).
set -euo pipefail
cd "$(dirname "$0")/.."
[ -f .env ] && set -a && . ./.env && set +a
NETWORK=${STELLAR_NETWORK:-testnet}
ADMIN_KEY=${STELLAR_ACCOUNT:-munis-deployer}
ISSUER_KEY=${MUNIS_ISSUER_ACCOUNT:-munis-issuer}
OUT=deployments/$NETWORK.json

stellar keys address "$ISSUER_KEY" >/dev/null 2>&1 || stellar keys generate "$ISSUER_KEY" --network "$NETWORK" --fund -q
ADMIN=$(stellar keys address "$ADMIN_KEY")
ISSUER=$(stellar keys address "$ISSUER_KEY")
W=target/wasm32v1-none/release
V=contracts/vendor/oz

step() { echo "• $*" >&2; }
deploy() { local wasm=$1; shift; stellar contract deploy -q --wasm "$wasm" --source "$ADMIN_KEY" --network "$NETWORK" -- "$@"; }
invoke() { local src=$1; shift; stellar contract invoke -q --source "$src" --network "$NETWORK" --send=yes "$@" >/dev/null; }

step "build contracts"
for p in munis-registry munis-identity-verifier demo-pool; do stellar contract build -q --package "$p"; done
(cd "$V" && (sha256sum -c SHA256SUMS >/dev/null 2>&1 || shasum -a 256 -c SHA256SUMS >/dev/null))

POLICY_ID=$(node -e 'import("./scripts/lib/credential.mjs").then(async m=>{const fs=await import("node:fs");console.log(String(await m.policyId(JSON.parse(fs.readFileSync("circuits/examples/policy.json","utf8")))));process.exit(0)})')
LABEL=$(node -p 'require("./circuits/examples/policy.json").name')
VK=$(node scripts/snark-to-soroban.mjs vk circuits/keys/verification_key.json)

step "deploy munis_registry"
REGISTRY=$(deploy $W/munis_registry.wasm --admin "$ADMIN" --verification_key "$VK")
step "register issuer and policy"
invoke "$ADMIN_KEY" --id "$REGISTRY" -- register_issuer --issuer "$ISSUER"
invoke "$ISSUER_KEY" --id "$REGISTRY" -- register_policy --issuer "$ISSUER" --policy_id "$POLICY_ID" --label "$LABEL"

step "deploy munis_identity_verifier"
IDV=$(deploy $W/munis_identity_verifier.wasm --registry "$REGISTRY" --policy_id "$POLICY_ID")
step "deploy OZ compliance and MTB token"
COMPLIANCE=$(deploy $V/rwa_compliance_example.wasm --admin "$ADMIN" --manager "$ADMIN")
TOKEN=$(deploy $V/rwa_token_example.wasm --name "Munis Demo T-Bill" --symbol MTB \
  --admin "$ADMIN" --manager "$ISSUER" --compliance "$COMPLIANCE" --identity_verifier "$IDV")
invoke "$ADMIN_KEY" --id "$COMPLIANCE" -- bind_tokens --tokens "[\"$TOKEN\"]" --operator "$ADMIN"

step "deploy demo_pool and approve it"
POOL=$(deploy $W/demo_pool.wasm --token "$TOKEN")
invoke "$ISSUER_KEY" --id "$REGISTRY" -- approve_contract --issuer "$ISSUER" --contract "$POOL"

cat > "$OUT" <<JSON
{
  "network": "$NETWORK",
  "rpcUrl": "https://soroban-testnet.stellar.org",
  "networkPassphrase": "Test SDF Network ; September 2015",
  "admin": "$ADMIN",
  "issuer": "$ISSUER",
  "policyId": "$POLICY_ID",
  "contracts": {
    "registry": "$REGISTRY",
    "identityVerifier": "$IDV",
    "compliance": "$COMPLIANCE",
    "token": "$TOKEN",
    "pool": "$POOL"
  },
  "deployedAt": "$(date -u +%Y-%m-%dT%H:%M:%SZ)"
}
JSON
step "wrote $OUT"
cat "$OUT"
