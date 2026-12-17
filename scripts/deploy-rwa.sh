#!/usr/bin/env bash
# Deploy the standard OpenZeppelin RWA (SEP-57) stack to testnet, unchanged,
# from OpenZeppelin/stellar-contracts at the commit pinned in Cargo.toml:
#   claim-topics-and-issuers, identity-registry, identity-verifier, compliance,
#   and the token "Munis Demo T-Bill" (MTB).
# Then try to mint to an address with no on-chain identity: the token calls
# identity_verifier.verify_identity(to) and the mint must fail. This shows the
# hook Munis replaces.
set -euo pipefail
cd "$(dirname "$0")/.."
[ -f .env ] && set -a && . ./.env && set +a
NETWORK=${STELLAR_NETWORK:-testnet}
ACCOUNT=${STELLAR_ACCOUNT:-munis-deployer}
OZ_REV=c7e9cc845ccffc21a4caf24fca02eb84727db66f
OZ=target/oz-stellar-contracts

if [ ! -d "$OZ" ]; then
  git clone -q https://github.com/OpenZeppelin/stellar-contracts "$OZ"
fi
git -C "$OZ" checkout -q "$OZ_REV"
W="$OZ/target/wasm32v1-none/release"
for p in rwa-claim-topics-and-issuers-example rwa-identity-registry-example \
         rwa-identity-verifier-example rwa-compliance-example rwa-token-example; do
  (cd "$OZ" && stellar contract build --package "$p" >/dev/null)
done

ADMIN=$(stellar keys address "$ACCOUNT")
deploy() { # wasm, constructor args...
  local wasm=$1; shift
  stellar contract deploy --wasm "$W/$wasm.wasm" --source "$ACCOUNT" --network "$NETWORK" -- "$@"
}
invoke() { stellar contract invoke --source "$ACCOUNT" --network "$NETWORK" --send=yes "$@"; }

CTI=$(deploy rwa_claim_topics_and_issuers_example --admin "$ADMIN" --manager "$ADMIN")
IRS=$(deploy rwa_identity_registry_example --admin "$ADMIN" --manager "$ADMIN")
IDV=$(deploy rwa_identity_verifier_example --admin "$ADMIN" --manager "$ADMIN" \
  --identity_registry_storage "$IRS" --claim_topics_and_issuers "$CTI")
CMP=$(deploy rwa_compliance_example --admin "$ADMIN" --manager "$ADMIN")
TOKEN=$(deploy rwa_token_example --name "Munis Demo T-Bill" --symbol MTB \
  --admin "$ADMIN" --manager "$ADMIN" --compliance "$CMP" --identity_verifier "$IDV")

invoke --id "$CMP" -- bind_tokens --tokens "[\"$TOKEN\"]" --operator "$ADMIN"
invoke --id "$IRS" -- bind_tokens --tokens "[\"$TOKEN\"]" --operator "$ADMIN"
invoke --id "$CTI" -- add_claim_topic --claim_topic 1 --operator "$ADMIN"

echo "claim-topics-and-issuers: $CTI"
echo "identity-registry:        $IRS"
echo "identity-verifier:        $IDV"
echo "compliance:               $CMP"
echo "token (MTB):              $TOKEN"
echo "symbol: $(invoke --id "$TOKEN" -- symbol)"

echo "mint 100 MTB to $ADMIN (no identity registered) — expected to FAIL:"
if invoke --id "$TOKEN" -- mint --to "$ADMIN" --amount 100 --operator "$ADMIN"; then
  echo "UNEXPECTED: mint succeeded" && exit 1
else
  echo "mint rejected by verify_identity, as expected"
fi
