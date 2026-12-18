# Munis

Private compliance for Stellar RWAs: a wallet proves on-chain, with a Groth16 proof, that a trusted issuer approved it for a SEP-57 token's policy, without publishing who it is.

Built during **Stellar Hacks: Full Orbit (Dec 14–29, 2026)**.

## Why

SEP-57 (T-REX) tokens keep a public identity registry: wallet → identity contract → country and KYC claims. Every verified holder's identity and positions are public. Institutions won't hold Stellar RWAs from wallets that publish their identity. Munis lets them prove compliance without exposing their book.

## Repo layout

| Path | What |
|---|---|
| `contracts/` | Soroban contracts (Rust, SDK 30): `munis_verifier`, later `munis_registry`, `demo_pool` |
| `circuits/` | Circom circuits and the Groth16 setup |
| `scripts/` | Proof conversion, deploy and demo scripts |
| `issuer/` | Mock KYC issuer (coming) |
| `app/`, `app-lib/` | Frontend (Scaffold Stellar, React + Vite) |
| `docs/` | Testnet contract IDs and transaction hashes, integration notes |

## Design notes

- **OpenZeppelin pinned to a commit.** The crates.io release of OpenZeppelin Stellar Contracts
  (0.8.0) only supports soroban-sdk 28. SDK 30 support is on their `main` branch, so the
  workspace pins `stellar-tokens` and friends to commit
  [`c7e9cc84`](https://github.com/OpenZeppelin/stellar-contracts/commit/c7e9cc845ccffc21a4caf24fca02eb84727db66f).
  Move to the next release once it ships.
- **The verifier stores its verifying key at deploy.** SDF's example takes the verifying key as a
  call argument. That lets any caller check a proof against a key they generated themselves,
  so a "valid proof" means nothing. `munis_verifier` takes the key once in its constructor and
  only verifies against that.
- **Frontend clients are generated with stellar-cli 30.** `stellar-scaffold` 0.0.34 is built on
  stellar-cli 28 and can't compile SDK 30 contracts, so `scripts/build-clients.sh` generates
  `app-lib/clients` instead (`npm start` and `npm run build` run it for you).

## How the proof works

`circuits/eligibility.circom` (Circom 2, Groth16 on BN254). Public inputs, in order:

| # | Input | Meaning |
|---|---|---|
| 0 | `policyId` | `Poseidon(maxBirthYear, jurisdictionSetRoot, minTier)` |
| 1 | `walletHash` | `Poseidon(addr_hi, addr_lo)` of the wallet that submits the proof |
| 2 | `nullifier` | `Poseidon(credentialSecret, policyId)`: one pass per credential per policy |
| 3 | `expiry` | pass expiry, at most the credential's expiry |
| 4 | `issuerRoot` | Merkle root (depth 16) of credentials the issuer approved |

The issuer approves `leaf = Poseidon(birthYear, jurisdiction, tier, credentialExpiry, Poseidon(secret))`.
The holder keeps `secret`, so the issuer can't link nullifiers to people. The circuit proves
the leaf is in `issuerRoot`, `birthYear <= maxBirthYear`, the jurisdiction is in the policy's
set (Merkle depth 8), `tier >= minTier`, and `expiry <= credentialExpiry`.

Every hash is checked to match across the circuit, TypeScript (`scripts/lib`) and Rust
(`contracts/munis_shared`). See the parity tests.

```bash
npm ci
npm run zk:test    # hash parity + 10 circuit tests (uses committed keys)
npm run zk:prove   # proof for example credential "alice"
npm run zk:setup   # recompile + new trusted setup (requires circom 2.2; changes the keys)
cargo test         # contract tests
```

## What's real vs. mocked

- **Real, on testnet:** on-chain Groth16 verification of the eligibility proof
  (`munis_verifier`, see [docs/testnet.md](docs/testnet.md)); the OpenZeppelin RWA token
  stack (unmodified) with the public identity check Munis will replace.
- **Simplified:**
  - The trusted setup is a **local, one-contributor** Powers of Tau and phase 2
    (`scripts/setup.sh`). Whoever ran it could forge proofs. Fine for a testnet demo,
    not for production.
  - Age is checked in whole years. The policy fixes `maxBirthYear` (policy year − minimum age), so
    policies are tied to a year and must be re-registered each year.
  - One pass per credential per policy (enforced by the nullifier). Moving to a new wallet needs
    the issuer to re-issue the credential with a new secret: revoking a pass keeps its nullifier used.
  - The issuer approves credentials as Merkle leaves. There's no signature check in the circuit.
- **Mocked:** the KYC issuer. `scripts/issuer-tree.mjs` and `circuits/examples/credentials.json`
  stand in for it, with made-up people.
- **Not built yet:** the registry (`prove`, `is_eligible`, `revoke`), the token hook, the
  demo pool and the app.

## Credits

Munis builds on ideas from [Immunis Protocol](https://github.com/OutstandingVick/immunis-protocol), my earlier prototype. No code or history was copied. The Groth16 verifier is adapted from SDF's [soroban-examples](https://github.com/stellar/soroban-examples) (Apache-2.0).
