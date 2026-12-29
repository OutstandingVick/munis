# Munis

**Private eligibility for regulated tokens on Stellar.** A zero-knowledge identity verifier for
SEP-57 (OpenZeppelin RWA) tokens: a wallet proves it is allowed to hold the token without putting
who it is on-chain.

[![CI](https://github.com/OutstandingVick/munis/actions/workflows/ci.yml/badge.svg)](https://github.com/OutstandingVick/munis/actions/workflows/ci.yml)
[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
![Stellar testnet](https://img.shields.io/badge/Stellar-testnet-black)

**Live:** https://usemunis.vercel.app (landing) · [demo](https://usemunis.vercel.app/app) (testnet, no wallet needed) · **Video:** [2-minute demo](https://youtu.be/G3SSW81ssjQ) · **For AI judges:** [AGENTS.md](AGENTS.md)

## The problem

SEP-57 (T-REX) tokens check every holder against an on-chain identity registry. That registry
links each verified wallet to an identity contract and a country code that anyone can read. Every
wallet a holder uses links back to the same identity, so their wallets, positions and jurisdiction can
be joined up. A fund that holds tokenized T-bills this way shows its book to competitors.

## What Munis does

Munis is a ZK identity verifier that plugs into SEP-57. Issuers keep doing KYC off-chain, and the
token stays the **standard, unmodified OpenZeppelin RWA token**. Munis replaces the public identity
lookup with a proof:

1. A KYC issuer approves a holder's facts (birth year, country, investor tier) as a leaf in a
   Merkle tree and publishes only the **root** on-chain.
2. The holder proves in their browser (Groth16, ~0.5 s) that their leaf satisfies a policy such as
   "18+, in NG/GB/DE/FR/CH, professional tier or above", bound to their wallet.
3. `munis_registry` verifies the proof **on-chain** and stores a **pass**: policy, expiry, issuer, nullifier.
   No birth year, no country, no name.
4. The token's identity check asks Munis "does this wallet hold a valid pass?" on every mint and transfer.

## Who it's for

Issuers of regulated real-world assets on Stellar (tokenized T-bills, funds, private credit), and
the institutional desks and DeFi pools they want as holders.

**Why not an allowlist or the OZ identity registry?** Both publish the list: an allowlist shows
exactly which wallets are verified, and the OZ registry adds each holder's identity contract and country.
Munis enforces the same rules while the chain only learns "this wallet passed this policy until this date".

**Why Stellar, why now?** Tokenized real-world assets on Stellar grew about 360% in 2026 to roughly
[$4.0B by late August](https://cointelegraph.com/news/stellar-tokenized-rwa-market-nears-4b-after-fourfold-2026-growth),
led by issuers such as Spiko, Franklin Templeton and Ondo. Very little of it reaches DeFi: Blend pools that accept RWAs held
[just over $2M](https://crypto.news/stellars-3b-rwa-market-faces-a-2m-defi-gap/). That report puts the gap
down mainly to round-the-clock pricing. We think public identity is a second barrier, for tokens that
check who holds them. That is our thesis: we have no issuer or pilot yet.

**What an issuer changes:** one constructor argument, or one `set_identity_verifier` call on a token
that's already live. The token code, compliance contract and off-chain KYC stay as they are.

## Demo in 60 seconds

![What the chain sees: standard SEP-57 vs Munis](docs/assets/04-chain-sees.jpg)

On the [live demo](https://usemunis.vercel.app/app):

1. **Use a demo wallet** (or connect Freighter on testnet) and fund it with Friendbot.
2. **Get a credential** from the mock KYC issuer: pick "Eligible fund desk".
3. **Prove eligibility**: the proof is made in your browser and checked on-chain by `munis_registry`.
4. **Renew** the pass for 30 more days: same credential, new proof, no new KYC.
5. **Get demo T-bills** (MTB) and **deposit** 600 into the pool.
6. **What the chain sees**: standard SEP-57 next to your Munis pass, with stellar.expert links.
7. **Try to break it**: replay the proof, use it for another wallet, send MTB to an unverified wallet.
   Each one fails with a named contract error.

| Proved and invested | Try to break it |
| --- | --- |
| ![](docs/assets/02-proved.jpg) | ![](docs/assets/03-break-it.jpg) |

## Architecture

```mermaid
flowchart LR
  I["KYC issuer<br/>(mock, api/)"] -- "leaf per approved holder" --> T["Merkle tree<br/>(depth 16)"]
  T -- "publish_root" --> R
  H["Holder's browser"] -- "secret + Merkle path" --> C["eligibility.circom<br/>Groth16 prover"]
  C -- "proof + 5 public inputs" --> R["munis_registry<br/>verify on-chain, store pass"]
  R -- "is_eligible" --> A["munis_identity_verifier<br/>(SEP-57 adapter)"]
  A -- "verify_identity" --> K["OZ RWA token (MTB)<br/>unmodified"]
  K -- "transfer" --> P["demo_pool"]
```

| Contract | Job |
| --- | --- |
| `munis_registry` | Issuers, root history (last 10), policies, nullifiers, passes. `prove` verifies Groth16 on-chain with BN254 host functions. |
| `munis_identity_verifier` | Implements the OZ RWA identity-verifier interface: `verify_identity` passes only if the registry says the account is eligible. |
| OZ RWA token + compliance | Unmodified OpenZeppelin examples, built from commit `c7e9cc84` (vendored wasm with checksums). |
| `demo_pool` | A deposit pool for MTB. The issuer approves it in the registry so it can hold the token. |
| `munis_shared` | Poseidon, walletHash and Groth16 verification shared by the contracts. |

Circuit public inputs, in order: `policyId`, `walletHash`, `nullifier`, `expiry`, `issuerRoot`.
`policyId = Poseidon(maxBirthYear, jurisdictionSetRoot, minTier)`;
`leaf = Poseidon(birthYear, jurisdiction, tier, credentialExpiry, Poseidon(secret))`;
`nullifier = Poseidon(secret, policyId)`; `walletHash = Poseidon(addr_hi, addr_lo)`.

## What's built on 2026 Stellar

- **BN254 pairing and Poseidon host functions** (Protocol 25): Groth16 verified on-chain for ~34M
  instructions, Poseidon matching circomlib bit for bit.
- **soroban-sdk 30 / Protocol 30** contracts, with `soroban-poseidon`.
- **OpenZeppelin Stellar RWA (SEP-57)** token and compliance, unmodified.
- **Stellar Wallets Kit** for Freighter and other wallets, plus a built-in testnet demo wallet.
- **stellar-sdk 17** runtime contract clients (`contract.Client.from`), no code generation.

## How to run

**Fastest:** open the [live demo](https://usemunis.vercel.app/app).

**Locally against testnet** (Node 22+, Rust 1.94.1 with `wasm32v1-none`, stellar-cli 30):

```bash
npm run demo:local
```

Opens the landing on http://localhost:5173 (demo at /app) with the issuer on :8787. In a fresh clone it first deploys
your own contracts to testnet. **Headless end to end** (two fresh wallets, proving in Node):

```bash
npm run demo
```

Tests: `cargo test --workspace`, `npm run zk:test`, `npm test --workspace issuer`.
Every command is listed in [AGENTS.md](AGENTS.md). Browser proving benchmark: `/bench`.

## Testnet

| Contract | ID |
| --- | --- |
| munis_registry | [`CCE6OU4ULUUSBWSYWJPBCAJDOIH24EMAVCHMH2WLRO45EF46JKRCRYRO`](https://stellar.expert/explorer/testnet/contract/CCE6OU4ULUUSBWSYWJPBCAJDOIH24EMAVCHMH2WLRO45EF46JKRCRYRO) |
| munis_identity_verifier | [`CCWINBCSC2MGDASIRHNNS6ZJXPSLENSMPI4DUIBTHMHJ5CE2V4KN3V7G`](https://stellar.expert/explorer/testnet/contract/CCWINBCSC2MGDASIRHNNS6ZJXPSLENSMPI4DUIBTHMHJ5CE2V4KN3V7G) |
| MTB token (OZ RWA) | [`CCOVKZUE3LS7T7CAFET7FBOLIDC2BOCU4J72CA3GE2ZDRKLM6U7R7QGU`](https://stellar.expert/explorer/testnet/contract/CCOVKZUE3LS7T7CAFET7FBOLIDC2BOCU4J72CA3GE2ZDRKLM6U7R7QGU) |
| OZ compliance | [`CDN5QCL677OM4O6DEA3YF4BWJEF4FBRUBUPD4JWCWQDYPO5CHYIHIIPD`](https://stellar.expert/explorer/testnet/contract/CDN5QCL677OM4O6DEA3YF4BWJEF4FBRUBUPD4JWCWQDYPO5CHYIHIIPD) |
| demo_pool | [`CCQR2VLXLISJ472LJ2Y6DFAIWQRCW5QRFAOQ2YOUNSJ3AITJWAGVY5UG`](https://stellar.expert/explorer/testnet/contract/CCQR2VLXLISJ472LJ2Y6DFAIWQRCW5QRFAOQ2YOUNSJ3AITJWAGVY5UG) |

The IDs are also in [deployments/testnet.json](deployments/testnet.json). The live-run tx hashes and every
earlier deployment are in [docs/testnet.md](docs/testnet.md).

## Security notes

- **Verifying key fixed at deploy.** The registry stores it in its constructor; nobody can verify
  against a key of their own choosing (SDF's example takes the key as a call argument).
- **Wallet binding.** The proof's `walletHash` must equal the hash of the `wallet` argument, and
  `wallet.require_auth()` must pass. A proof seen on-chain is useless to another wallet (`WalletMismatch`).
- **Canonical inputs.** The host reduces field elements mod r, so `x + r` would verify like `x`.
  `prove` rejects any public input ≥ r (`NonCanonicalInput`).
- **Nullifiers.** `Poseidon(secret, policyId)`: one wallet per credential per policy (`NullifierUsed`).
  A nullifier's TTL outlives its pass by 30 days, and a test shows an archived nullifier still blocks
  reuse (`contracts/munis_tests/tests/archival.rs`).
- **Renewal.** The wallet that holds a pass can extend it with the same credential and a later expiry, never
  past the credential's own. Replays, other wallets and revoked holders are rejected
  (`contracts/munis_tests/tests/renewal.rs`).
- **Root history.** Proofs must use one of the issuer's last 10 roots: new credentials don't break proofs in flight.
- **Revocation.** The issuer can revoke a pass; its nullifier stays used and it can't be renewed.
- **Issuer key.** Held only in the hosting environment (`ISSUER_SECRET`), never logged or returned.
  The holder's secret never leaves the browser: the issuer only sees `Poseidon(secret)`.

## What's real vs. mocked

- **Real, on testnet:** on-chain Groth16 verification, passes, nullifiers, the unmodified OZ RWA token
  enforcing Munis on every mint and transfer, the pool, browser proving, wallet-signed transactions.
- **Mocked:** the KYC issuer. It approves whatever birth year, country and tier you type, and the app says so.
- **Demo wallet:** a throwaway testnet keypair kept in your browser tab, so you can try it without an extension.
- **Testnet only, unaudited.**
- **Trusted setup:** local, single contributor. Whoever ran it could forge proofs. Fine for a demo, not production.
- **OpenZeppelin pinned to commit `c7e9cc84`**: crates.io 0.8.0 only supports soroban-sdk 28; SDK 30
  support is on their `main` branch. Move to the next release when it ships.

## Costs

| | |
| --- | --- |
| `prove` on-chain | ~34M CPU instructions (8.5% of the 400M tx limit), ~438 KB memory |
| `prove` fee | 0.04 to 0.17 XLM, measured on testnet on Dec 29 and Dec 19 |
| Browser proving | ~0.5 s on a laptop, 10 MB of keys downloaded once and cached |
| Circuit | 15,553 constraints |

Details: [docs/costs.md](docs/costs.md).

## What Munis does not hide

- **Balances and transfers.** Amounts and wallet addresses are public, as with any Stellar token. Munis
  hides who is behind the wallet, not what the wallet does.
- **That a wallet passed a policy.** Anyone can see the pass, its policy and its expiry.
- **Links between a holder's wallets, unless each has its own credential.** One credential makes a pass for one
  wallet per policy, so using several wallets means asking the issuer for several credentials.
- **Holders in a small crowd.** Root updates are public, so if few credentials are issued around the
  same time, timing can narrow down who proved. The demo issuer's tree is small.
- **Facts from the issuer.** The issuer did the KYC and knows them. It never sees the secret or the nullifier.

## Limits and next steps

- **Yearly policies.** Age is checked against a `maxBirthYear` fixed in the policy, so policies are re-registered each year.
- **Wallet rotation** needs the issuer to re-issue the credential with a new secret.
- **Real KYC provider** behind the issuer API, with signed credentials.
- **Multi-party trusted setup** before any real value.
- **Mainnet** after an audit.

## Built during Stellar Hacks: Full Orbit (Dec 14–29, 2026)

Munis grows out of [Immunis Protocol](https://github.com/OutstandingVick/immunis-protocol), my earlier
prototype; no code or history was copied. New here: proofs verified **on-chain** (Immunis checked them
off-chain), integration with the standard SEP-57 token through its identity-verifier hook, policies
committed into the proof, wallet binding, nullifiers with archival-safe TTLs, browser proving, the
hosted mock issuer and the live demo. The Groth16 verifier is adapted from SDF's
[soroban-examples](https://github.com/stellar/soroban-examples) (Apache-2.0).

Licensed under [Apache-2.0](LICENSE).
