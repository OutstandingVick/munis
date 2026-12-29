# Integrating Munis with OpenZeppelin RWA (SEP-57)

Checked against OpenZeppelin/stellar-contracts at `c7e9cc84` (SDK 30).

## Where the token checks identity

`packages/tokens/src/rwa/storage.rs`. The token holds the address of an external identity
verifier contract and calls `IdentityVerifierClient::verify_identity(account)`:

- transfers (`validate_transfer`, ~line 1380): `verify_identity(from)` (unless exempt) and `verify_identity(to)`
- mint (~364), forced transfer (~417), recovery (~594), and approve/transfer_from (~1010)

`verify_identity` returns nothing and must panic to reject. Testnet confirmed it: minting MTB
to a wallet with no identity fails with `IdentityNotFound` (#321).

## a. Can we swap in a custom identity verifier? Yes.

The verifier is just an address the token calls through the `IdentityVerifier` trait.
The token exposes `set_identity_verifier(identity_verifier, operator)` (manager role) and also
takes the verifier in its constructor. The trait's docs say verification is
"architecture-dependent (claim-based, merkle tree, zero-knowledge, etc.)" and give no
default, so a ZK verifier is the intended extension point.

Munis plan: `munis_registry` implements `IdentityVerifier`.
- `verify_identity(account)`: panic unless `is_eligible(account)` (unexpired, unrevoked pass
  created by an on-chain verified proof).
- `recovery_target(old)`: return `None` (no recovery in the hackathon scope; document it).
- `set_claim_topics_and_issuers` / `claim_topics_and_issuers`: required by the trait. Accept and
  store an address, unused by Munis. Decide in P2 whether to implement the trait fully or only
  the methods the token calls (the client calls by function name).

## b. Can a compliance module call `is_eligible` instead? Yes (fallback).

Compliance hooks (`transferred`, `created`, `destroyed`) run after the state change, in the
same transaction, and reject by panicking. A module registered on `transferred`/`created` can
call `munis_registry.is_eligible(from/to)` and panic if not. Downside: the token still calls the
standard identity verifier first, so the public registry is still needed. That defeats
the privacy point. Use (a); keep (b) as the fallback only.

## c. Does a pool contract need its own identity to hold the token? Yes.

`verify_identity(to)` runs for every recipient, contracts included. A contract can't make a
ZK proof about a person. So `munis_registry` needs an admin- or issuer-controlled allow-list
for contract addresses (e.g. `approve_contract(pool)`), and `verify_identity` passes if the
account has a valid pass or is an approved contract. On withdrawals the pool is `from`, so
the same check applies.

## What `munis_registry.prove` must check (Phase 2)

The circuit only proves facts about the credential. The registry must check the rest
before it records a pass. Public inputs are `[policyId, walletHash, nullifier, expiry, issuerRoot]`.

1. `caller.require_auth()`, then `walletHash == munis_shared::wallet_hash(caller)`.
   Without this, anyone who sees a proof in the mempool or on-chain could replay it for
   their own wallet. walletHash is deliberately not in the credential leaf: the
   credential belongs to a person, and the proof binds it to one wallet.
2. `issuerRoot` is a root registered by a trusted issuer (and not revoked).
3. `policyId` is a registered policy. The policy fixes `maxBirthYear` (= policy year − minAge),
   so the prover can't choose "the current year". Age is checked in whole years. A policy has
   to be re-registered with a new maxBirthYear each year (or keep several active).
4. `expiry > ledger timestamp` (the circuit only checks expiry <= credentialExpiry).
   The pass's TTL should not outlive `expiry`.
5. `nullifier` is unused for this policy; store it. One credential works for one wallet per
   policy, so a holder can't share it across many wallets. The one exception is a renewal: the
   wallet that holds the pass made with this nullifier may prove again with a later expiry.
6. `munis_verifier.verify_proof(proof, inputs) == true`.

Cost so far: verify is ~34M CPU instructions (8.5% of the per-tx limit), and walletHash is one
Poseidon(2). There's plenty of room for these checks in the same transaction.

Open question for Phase 2: one pass per (credential, policy) means a holder who changes
wallets has to wait for the old pass to expire or be revoked. Revocation by nullifier
handles this.

## Phase 2: what changed vs. standard SEP-57

Built and running on testnet (docs/testnet.md). Compared with OpenZeppelin's standard RWA setup:

| | Standard SEP-57 (OZ examples) | Munis |
|---|---|---|
| Token contract | OZ RWA token | **Same wasm, unmodified** (`contracts/vendor/oz`) |
| Compliance contract | OZ compliance | **Same wasm, unmodified** |
| Identity verifier | claim-topics-and-issuers + identity registry storage + per-user identity contracts with signed claims | `munis_identity_verifier` → `munis_registry.is_eligible(account, policy)` |
| What's on-chain per holder | wallet → identity contract → country, claims | a pass: `{expiry, nullifier, issuer}` under (wallet, policyId). No birth year, country or tier |
| How a holder gets verified | issuer writes claims to the holder's identity contract | holder submits a Groth16 proof; the registry verifies it on-chain |
| Contracts holding the token (pools) | need an identity contract with claims | issuer calls `approve_contract(pool)` |
| Recovery (`recovery_target`) | identity registry tracks old → new wallet | not supported (returns `None`); re-issue the credential |

The only token-side change is the constructor argument (or `set_identity_verifier`). The OZ
`IdentityVerifier` trait also declares `set_claim_topics_and_issuers` / `claim_topics_and_issuers`.
The token never calls them, so `munis_identity_verifier` doesn't implement them. It implements
exactly the two functions the token calls (`verify_identity`, `recovery_target`); the integration
tests run against the real OZ token wasm to prove that's enough.

### Design choices

- **Groth16 inside the registry, not a call to `munis_verifier`.** One contract, one copy of the
  verifying key, no cross-contract call. The code is shared (`munis_shared::groth16`), so
  `munis_verifier` stays available as a standalone verifier. `prove` costs ~34M CPU (8.5%).
- **An adapter per token, not the registry as the verifier.** The OZ token calls
  `verify_identity(account)` with no policy argument, so something has to fix the policy per token.
  The adapter is 2 KB, immutable, and keeps the registry shared by many tokens and policies.
- **Policy and root IDs are `U256`** (field elements, the same as the proof's public inputs), not
  `BytesN<32>`.
- **Public inputs must be canonical (< r).** The SDK reduces `Bn254Fr` mod r, so `nullifier + r`
  would verify like `nullifier` but not match the stored one. `prove` rejects it with
  `NonCanonicalInput`. Test: `non_canonical_public_input_fails`.

### Known limits

- The used-nullifier entry is kept for the pass's lifetime plus 30 days. Rent for it and the pass is
  most of the `prove` fee (0.04 to 0.17 XLM measured, see docs/costs.md). If it's ever archived, reading it needs a restore, so it can't be silently treated as unused.
- `remove_issuer` stops new passes; existing passes stay valid until expiry or `revoke`.
