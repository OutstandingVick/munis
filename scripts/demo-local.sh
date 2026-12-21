#!/usr/bin/env bash
# One command: the full Munis demo on your machine, against Stellar testnet.
#   npm run demo:local
# 1. If you don't hold the key of the issuer in deployments/testnet.json (a fresh clone),
#    deploy your own stack to testnet (creates and funds munis-deployer / munis-issuer keys).
# 2. Start the mock issuer on :8787 with the issuer key from your stellar-cli keystore.
# 3. Start the app on :5173; Vite proxies /api to the issuer.
set -euo pipefail
cd "$(dirname "$0")/.."

need() { command -v "$1" >/dev/null || { echo "missing: $1 ($2)"; exit 1; }; }
need stellar "https://developers.stellar.org/docs/tools/cli"
need node "Node 22+"
need cargo "Rust, see rust-toolchain.toml"

[ -d node_modules ] || npm ci

ISSUER=$(node -p 'require("./deployments/testnet.json").issuer')
MINE=$(stellar keys address munis-issuer 2>/dev/null || true)
if [ "$MINE" != "$ISSUER" ]; then
	echo "==> You don't hold this deployment's issuer key: deploying your own stack to testnet"
	./scripts/deploy.sh
fi

ISSUER_SECRET=$(stellar keys secret munis-issuer)
export ISSUER_SECRET
export ISSUER_DATA_DIR="$PWD/issuer/data"
export ALLOWED_ORIGINS="http://localhost:5173"

npm run --silent --workspace issuer start &
ISSUER_PID=$!
trap 'kill $ISSUER_PID 2>/dev/null' EXIT
unset ISSUER_SECRET

for _ in $(seq 1 30); do curl -sf localhost:8787/api/health >/dev/null && break; sleep 1; done
curl -sf localhost:8787/api/health >/dev/null || { echo "issuer failed to start"; exit 1; }

echo "==> Open http://localhost:5173 (landing; demo at /app; issuer on :8787/api, MOCK KYC)"
npm start
