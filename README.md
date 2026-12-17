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

## What's real vs. mocked

Work in progress. This section will list exactly what runs on testnet and what is mocked.

- Real: (filled in as each piece is verified on testnet)
- Mocked: the KYC issuer (planned)

## Credits

Munis builds on ideas from [Immunis Protocol](https://github.com/OutstandingVick/immunis-protocol), my earlier prototype. No code or history was copied. The Groth16 verifier is adapted from SDF's [soroban-examples](https://github.com/stellar/soroban-examples) (Apache-2.0).
