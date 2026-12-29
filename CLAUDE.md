# Munis — context for Claude

Zero-knowledge identity verifier for SEP-57 (T-REX / OpenZeppelin RWA) tokens on Stellar.
A wallet proves with Groth16 that a trusted issuer approved it for a policy (age, jurisdiction,
tier) without revealing who it is. Proofs are verified ON-CHAIN in Soroban (never off-chain with a
digest adapter, the weakness of the earlier Immunis prototype).

Hackathon: Stellar Hacks: Full Orbit. Window Dec 14–29, 2026; deadline Dec 29 21:00 WAT; target Dec 28.
Judging: working product 30, innovation 25, market fit 25, code quality 20. Judges clone and run
the repo: anything not verifiable counts as not done.

## Rules
- Never add Claude as co-author or contributor on commits or PRs.
- Small commits, plain messages. No code or history from immunis-protocol.
- Never claim something works without a passing test or a testnet transaction hash.
- No secrets in the repo: .env is gitignored, .env.example is committed.
- Keep README "What's real vs. mocked" honest.

## Architecture
1. circuits/eligibility.circom: Groth16. Public, in order: policyId, walletHash, nullifier, expiry,
   issuerRoot. policyId = Poseidon(maxBirthYear, jurisdictionSetRoot, minTier) (the policy fixes the
   year). leaf = Poseidon(birthYear, jurisdiction, tier, credentialExpiry, Poseidon(secret)), issuer
   Merkle depth 16, jurisdiction set depth 8. nullifier = Poseidon(secret, policyId).
   walletHash = Poseidon(addr_hi, addr_lo) of the 32-byte address payload.
   Hashes live in scripts/lib (TS) and contracts/munis_shared (Rust); keep them in sync and
   regenerate parity vectors (npm run zk:parity). Keys in circuits/keys are committed and match
   the deployed verifier: rerunning zk:setup changes them and requires a redeploy.
2. contracts/munis_shared: Poseidon, walletHash, groth16::verify (shared code, rlib).
   contracts/munis_verifier: standalone Groth16 verifier (Phase 0/1).
3. contracts/munis_registry: issuers, root history (10), policies, nullifiers, passes. prove() checks
   auth, walletHash, policy, root, expiry, nullifier (reusable only by the same wallet to extend its
   live or expired pass), then Groth16 inline. Public inputs must be < r.
4. contracts/munis_identity_verifier: the OZ token's identity verifier, one per (token, policy).
   OZ token + compliance are the unmodified wasm in contracts/vendor/oz (scripts/vendor-oz.sh).
5. contracts/demo_pool: deposit box; the token checks both sides. Issuer approves the pool.
   contracts/munis_tests: end-to-end Rust tests against the real OZ wasm (fixtures: scripts/gen-test-fixtures.mjs).
   Contract crates must not depend on each other (duplicate exports in wasm); use #[contractclient].
6. app/: React + Vite. Landing at / (app/src/landing), guided demo at /app (app/src/flow, lazy-loaded), dark by default with a purple/orange accent (app/src/styles/tokens.css), in-browser proving, runtime contract clients.
   issuer/: MOCK KYC issuer (Hono), served on Vercel via api/[...path].ts; Upstash store + lock in prod.
   `npm run demo` = headless e2e testnet run; `npm run demo:local` = app + issuer locally.

## Versions
Stellar CLI 30.0.1, soroban-sdk 30.0.0, OpenZeppelin stellar-contracts pinned to a main commit
(crates.io 0.8.0 targets SDK 28), Node 22.12+, circom 2.2.x, snarkjs 0.8.x.

## Commands
- `cargo test` — contract tests
- `npm run deploy` then `npm run demo` — full testnet flow; IDs in deployments/testnet.json
- `npm run zk:test` — hash parity + circuit tests; `npm run zk:prove`, `npm run zk:setup`
- `npm run build` — frontend (vite; proving keys are hashed assets). `npm run check:live` — live status.
- Lint: cargo fmt, clippy -D warnings, `npm run lint --workspace app|issuer`, prettier (all in CI).
- Registry must check what's listed in docs/integration-notes.md ("What munis_registry.prove must check").
- docs/testnet.md: deployed IDs and tx hashes. docs/costs.md: CPU, fees, constraints, proving time.
