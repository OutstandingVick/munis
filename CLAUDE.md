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
1. circuits/: Circom Groth16. Private: birth year, jurisdiction, tier, salt, credential secret.
   Public: policy ID, wallet hash, nullifier, expiry, issuer Merkle root.
   Credential = Poseidon(facts); nullifier = Poseidon(secret, policyId).
2. contracts/munis_verifier: Groth16 on BN254 (adapted from SDF soroban-examples).
3. contracts/munis_registry: register_issuer_root, prove, is_eligible, revoke; passes with TTL.
4. OZ RWA token calls is_eligible (custom identity verifier or compliance module).
5. contracts/demo_pool: lending-style pool admitting the T-bill token via Munis.
6. app/: Scaffold Stellar frontend, mock issuer, in-browser proving. `npm run demo` = e2e testnet run.

## Versions
Stellar CLI 30.0.1, soroban-sdk 30.0.0, OpenZeppelin stellar-contracts pinned to a main commit
(crates.io 0.8.0 targets SDK 28), Node 22.12+, circom 2.2.x, snarkjs 0.8.x.

## Commands
- `cargo test` — contract tests
- `stellar contract build` — build wasm
- See docs/testnet.md for deployed IDs.
