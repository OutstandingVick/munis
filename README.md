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

## Try it

![Munis guided flow](docs/assets/01-start.jpg)

```bash
npm run demo:local
```

Then open http://localhost:5173 and click **Use a demo wallet**. Details in [AGENTS.md](AGENTS.md).
The flow: connect, get a mock credential, prove in the browser (~0.5 s, 10 MB keys cached after
the first run), get demo T-bills, deposit, then see what the chain stores and try to break it.

| Proved and invested | Try to break it |
| --- | --- |
| ![](docs/assets/02-proved.jpg) | ![](docs/assets/03-break-it.jpg) |

## Run the testnet demo

Needs Stellar CLI 30.0.1, Rust 1.94 with `wasm32v1-none`, Node 22.12+.

```bash
npm ci
cp .env.example .env
stellar keys generate munis-deployer --network testnet --fund
npm run deploy   # registry, identity verifier, OZ token + compliance, pool (~1.5 min)
npm run demo     # wallet A proves and deposits MTB; wallet B is rejected by the token (~1 min)
```

`npm run deploy` writes `deployments/testnet.json`. The committed copy points at the live
deployment listed in [docs/testnet.md](docs/testnet.md), so `npm run demo` also works without
redeploying (you need the issuer key for `publish_root`, so redeploy if you're not the deployer).

## Contracts

| Contract | What it does |
|---|---|
| `munis_registry` | Issuers, root history (last 10), policies, nullifiers, passes. `prove` verifies the Groth16 proof on-chain; `is_eligible` answers the token |
| `munis_identity_verifier` | The OZ RWA token's identity verifier: one per (token, policy), calls `is_eligible` |
| `demo_pool` | Deposit/withdraw MTB. No checks of its own: the token checks both sides |
| `munis_verifier` | Standalone Groth16 verifier (Phase 0/1). The registry shares its code |
| `contracts/vendor/oz` | OpenZeppelin RWA token and compliance wasm, unmodified, from the pinned commit |

What changed vs. standard SEP-57: [docs/integration-notes.md](docs/integration-notes.md).

## Security notes

- **Verifying key fixed at deploy.** `munis_registry` stores the key in its constructor. Nobody can
  pass their own key per call (SDF's example takes it as an argument).
- **Wallet binding.** The proof's `walletHash` must equal `Poseidon(addr_hi, addr_lo)` of the `wallet`
  argument, and `wallet.require_auth()` must pass. A proof seen on-chain can't be reused by another wallet.
- **Canonical public inputs.** The SDK reduces field elements mod r, so `nullifier + r` would verify
  like `nullifier` but be stored differently. `prove` rejects any public input ≥ r (`NonCanonicalInput`).
- **Nullifiers.** `Poseidon(secret, policyId)`: one pass per credential per policy. Revoking a pass
  keeps its nullifier used. Archived nullifiers still block reuse (see docs/costs.md).
- **Root history.** A proof must use one of the issuer's last 10 roots, so a newly issued credential
  doesn't invalidate proofs in flight, and old roots age out.
- **Trusted setup.** Local, single contributor: whoever ran `scripts/setup.sh` could forge proofs.
  Testnet demo only. Production needs a multi-party ceremony.

## What's real vs. mocked

- **Real, on testnet:** the whole flow. A wallet proves eligibility with Groth16, verified
  on-chain by `munis_registry`. The unmodified OpenZeppelin RWA token asks Munis on every
  mint and transfer, and blocks wallets without a pass. An issuer-approved pool holds the
  token. See [docs/testnet.md](docs/testnet.md).
- **Simplified:**
  - The trusted setup is a **local, one-contributor** Powers of Tau and phase 2
    (`scripts/setup.sh`). Whoever ran it could forge proofs. Fine for a testnet demo,
    not for production.
  - Age is checked in whole years. The policy fixes `maxBirthYear` (policy year − minimum age), so
    policies are tied to a year and must be re-registered each year.
  - One pass per credential per policy (enforced by the nullifier). Moving to a new wallet needs
    the issuer to re-issue the credential with a new secret: revoking a pass keeps its nullifier used.
  - The issuer approves credentials as Merkle leaves. There's no signature check in the circuit.
  - The pool is a deposit box (1 share per token), not a money market.
  - No account recovery: `recovery_target` returns `None`.
- **Mocked:** the KYC issuer. `issuer/` is a MOCK KYC provider: it approves whatever birth year,
  country and tier you type, and the app says so. It never sees the holder's secret, only
  Poseidon(secret). The app's "demo wallet" is a throwaway testnet keypair kept in the browser tab,
  so judges can try it without a wallet extension; a real wallet via Stellar Wallets Kit also works.
- **Not built:** passkey smart wallets, a production trusted setup, real KYC.

## Credits

Munis builds on ideas from [Immunis Protocol](https://github.com/OutstandingVick/immunis-protocol), my earlier prototype. No code or history was copied. The Groth16 verifier is adapted from SDF's [soroban-examples](https://github.com/stellar/soroban-examples) (Apache-2.0).
