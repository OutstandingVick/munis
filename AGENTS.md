# AGENTS.md

How to install, build, test, deploy and verify Munis. Written for people and AI agents judging or
changing the repo. Every command below was run from a fresh clone on 2026-12-19 (macOS, Node 24,
stellar-cli 30.0.1, circom 2.2.3): all passed, including `npm run demo` and `npm run demo:local` on testnet.
Live: https://munis-gilt.vercel.app (landing), demo at https://munis-gilt.vercel.app/app

## Repo map

| Path | What |
| --- | --- |
| `circuits/eligibility.circom` | Groth16 circuit. Compiled keys in `circuits/keys/` (committed, match the deployed registry). |
| `circuits/test/` | Circuit tests (node:test). `circuits/examples/` holds example credentials and the policy. |
| `contracts/munis_registry` | Issuers, roots, policies, nullifiers, passes; on-chain Groth16 in `prove`. |
| `contracts/munis_identity_verifier` | SEP-57 identity-verifier adapter for the OZ RWA token. |
| `contracts/demo_pool` | Deposit pool for the token. |
| `contracts/munis_shared` | Poseidon, walletHash, Groth16 verify (shared Rust). |
| `contracts/munis_tests` | End-to-end Rust tests against the real OZ wasm. |
| `contracts/vendor/oz` | Unmodified OZ RWA token + compliance wasm, with `SHA256SUMS` and `SOURCE`. |
| `issuer/` | MOCK KYC issuer (Hono). Local server `src/server.ts`; tests in `test/`. |
| `api/[...path].ts` | The same issuer as a Vercel function (production). |
| `app/` | React + Vite app: guided flow in `src/flow/`, chain + ZK glue in `src/munis/`, prover in `src/zk/`. |
| `scripts/` | Deploy, demo, circuit build/setup, `check-live.mjs`. `scripts/lib/` is shared by Node, issuer and browser. |
| `deployments/testnet.json` | **Contract IDs, issuer and policy id.** Everything reads IDs from here. |
| `docs/testnet.md` | Every deployment and tx hash. `docs/costs.md`: CPU, fees, proving time. |

## Prerequisites

Node 22+, Rust 1.94.1 with target `wasm32v1-none` (pinned in `rust-toolchain.toml`), stellar-cli 30.0.1.
circom 2.2.3 only to rebuild the circuit.

## Commands

| Command | What it does |
| --- | --- |
| `npm ci` | Install all JS workspaces (app, issuer). |
| `npm run build` | Build the app to `app/dist`. |
| `cargo test --workspace` | Contract tests (registry flow 23, renewal 7, pool 3, archival 1, parity 2, verifier 6). |
| `npm run zk:test` | Hash parity vectors (JS vs circomlib) and 10 circuit tests. |
| `npm test --workspace issuer` | Issuer tests, offline (fake chain, fake Upstash). |
| `npm run lint --workspace app` / `--workspace issuer` | ESLint, zero warnings. `cargo fmt --check`, `cargo clippy -- -D warnings` for Rust. |
| `npm run deploy` | Deploy registry, adapter, OZ token + compliance, pool to testnet; writes `deployments/testnet.json`. Creates and funds `munis-deployer` / `munis-issuer` keys in the stellar-cli keystore if missing. |
| `npm run demo` | Headless end to end on testnet: two fresh wallets, Node proving, a renewal and a rejected replay, prints every tx hash. Needs the `munis-issuer` key of the deployment (run `npm run deploy` first in a fresh clone). |
| `npm run demo:local` | Landing on :5173 (demo at /app) + issuer on :8787 against testnet. Deploys your own stack first if you don't hold the issuer key. |
| `npm run check:live` | OK/FAIL checks of the live site, issuer API and registry (RPC). `MUNIS_URL=` to point elsewhere. |
| `./scripts/check-circuit.sh` | Committed r1cs hash, witness generator and verifying key match the circuit source (needs circom). |

## Environment variables (issuer)

Set in the Vercel project (production) or your shell (local). Never commit values. Template: `.env.example`.

| Variable | Required | Meaning |
| --- | --- | --- |
| `ISSUER_SECRET` | yes | Secret key of the issuer account in `deployments/testnet.json`. Signs `publish_root` and the faucet mint. |
| `UPSTASH_REDIS_REST_URL` | on Vercel | Upstash Redis REST endpoint: leaves, faucet claims, rate limits, issuer lock. |
| `UPSTASH_REDIS_REST_TOKEN` | on Vercel | Upstash REST token. |
| `ALLOWED_ORIGINS` | yes | Comma-separated CORS origins (production domain and `http://localhost:5173`). |
| `ISSUER_STORE` | no | `upstash` (default on Vercel) or `file` (default locally). |
| `LIMIT_CREDENTIALS_PER_IP_HOUR`, `LIMIT_CREDENTIALS_PER_HOUR`, `FAUCET_AMOUNT` | no | Rate limits (10, 200) and MTB per faucet claim (1000). |

## Reproducing the tx hashes in docs/testnet.md

- **Headless run** (`npm run demo` section): `npm run deploy && npm run demo` prints the same steps with new hashes
  (publish_root, prove, mint, deposit, then the two NotEligible rejections).
- **Live demo run**: open the live URL in a fresh browser profile, click through the flow; each step
  shows its stellar.expert link. `npm run check:live` confirms the deployment those hashes belong to.
- Any hash: `https://stellar.expert/explorer/testnet/tx/<hash>`.

## Known limitations

Mock KYC issuer (approves anything); testnet only; unaudited; single-contributor trusted setup;
policies fixed to a year; wallet rotation needs a re-issued credential; balances stay public; OpenZeppelin pinned to a `main`
commit until a release supports soroban-sdk 30. See README "What's real vs. mocked".

## Rules for changes

- Hashes must match across circom, JS and Rust: run `npm run zk:test` and `cargo test`.
- Changing the circuit changes the verifying key: rerun `npm run zk:setup`, then `npm run deploy`.
- Never commit secrets: keys live in the stellar-cli keystore or hosting env vars.
