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
5. `nullifier` is unused for this policy; store it. One credential gets one pass per
   policy, so a holder can't share one credential across many wallets.
6. `munis_verifier.verify_proof(proof, inputs) == true`.

Cost so far: verify is ~34M CPU instructions (8.5% of the per-tx limit), and walletHash is one
Poseidon(2). There's plenty of room for these checks in the same transaction.

Open question for Phase 2: one pass per (credential, policy) means a holder who changes
wallets has to wait for the old pass to expire or be revoked. Revocation by nullifier
handles this.
