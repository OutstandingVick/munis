# AGENTS.md

How to run, test and change Munis. For people and coding agents.

## One command

```bash
npm run demo:local
```

Starts the mock issuer on :8787 and the app on http://localhost:5173, against Stellar testnet.
If you don't hold the issuer key for `deployments/testnet.json` (any fresh clone), it first
deploys your own contracts to testnet with `scripts/deploy.sh` (it creates and funds the
`munis-deployer` and `munis-issuer` keys in your stellar-cli keystore). Then open the app and
click **Use a demo wallet**.

Needs: Node 22+, Rust (pinned in `rust-toolchain.toml`, target `wasm32v1-none`),
stellar-cli 30. circom 2.2.3 is only needed to rebuild the circuit; compiled keys are committed.

## Other commands

| Command | What it does |
| --- | --- |
| `npm run demo` | Headless end-to-end demo on testnet (two fresh wallets, Node proving) |
| `npm run deploy` | Deploy registry, adapter, OZ token, compliance, pool; writes `deployments/testnet.json` |
| `cargo test --workspace` | Contract tests (registry flow, pool, archival, Poseidon parity, verifier) |
| `npm run zk:test` | Circuit tests and JS↔Rust hash parity vectors |
| `npm test --workspace issuer` | Issuer service tests (offline, fake chain) |
| `npm run build` | Build the app (copies ZK assets, generates contract clients) |
| `./scripts/check-circuit.sh` | Check committed circuit keys match the circuit source |

## Layout

- `circuits/`: `eligibility.circom`, committed keys in `circuits/keys/`.
- `contracts/`: `munis_registry` (proofs, passes, nullifiers), `munis_identity_verifier`
  (OZ SEP-57 hook), `demo_pool`, `munis_shared` (Poseidon, Groth16), `munis_tests`.
- `issuer/`: MOCK KYC issuer (Hono). Env: `ISSUER_SECRET` (required, never logged),
  `ALLOWED_ORIGIN`, `ISSUER_STORE=file|upstash`, rate limits. See `issuer/src/config.ts`.
- `app/`: React + Vite. The guided flow is in `app/src/flow/`, chain and ZK glue in `app/src/munis/`.
- `scripts/lib/`: hashing, Merkle trees, circuit input, proof encoding. Shared by Node, the issuer and the browser.

## Rules for changes

- Hashes must match across circom, JS and Rust: run `npm run zk:test` and `cargo test`.
- Changing the circuit changes the verification key: re-run `scripts/setup.sh` and redeploy.
- Never commit secrets. Issuer and deployer keys live in the stellar-cli keystore or hosting env vars.
