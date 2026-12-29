# Costs

Network limits (testnet, Protocol 30, from `stellar network settings`): 400,000,000 CPU
instructions and 40 MiB (41,943,040 bytes) of memory per transaction.

## Groth16 verify with 5 public inputs

Probe circuit `circuits/cost5` (5 public inputs, the eligibility circuit's count). Verify cost
depends on the number of public inputs, not on circuit size.

| Measure | Value | Share of per-tx limit | Source |
|---|---|---|---|
| CPU instructions | 34,062,513 | 8.5% | testnet simulation (`scripts/measure-cost.mjs`) |
| CPU instructions | 32,214,242 | 8.1% | local host budget (`five_input_verify_cost` test) |
| Memory | 230,184 bytes | 0.5% | local host budget (RPC no longer reports memory) |
| Fee charged | 12,791 stroops (0.0012791 XLM) | — | [testnet tx `50f3365d…`](https://stellar.expert/explorer/testnet/tx/50f3365d277ce02bf1e805bfe44067ee20db103e2a25cd74909ba959bef64daa) |

Contract: `CBK4IKK33CGGGF5AEEOZ72OR2CODT3FTK65FWMVXNC7ADEDFY2HYO2YC` (munis-verifier with the
probe's verifying key). Well under the 60% budget, leaving most of the transaction for the
registry's own work (walletHash Poseidon, storage writes).

## Eligibility circuit (circuits/eligibility.circom)

| Measure | Value |
|---|---|
| Constraints | 7,435 non-linear + 8,118 linear (15,553), 15,575 wires |
| Public / private inputs | 5 / 56 |
| Merkle depths | issuer 16 (65,536 credentials), jurisdiction set 8 (256 codes) |
| Powers of Tau | 2^15 |
| Proving time, Node 24, Apple Silicon | 579–742 ms (`scripts/prove.mjs`, tests) |
| Trusted setup time | 2 min 43 s (`scripts/setup.sh`) |
| Proving key size | 6.7 MB (`circuits/keys/eligibility.zkey`) |
| On-chain verify, testnet simulation | 34,067,493 CPU instructions (8.5% of the limit), resource fee 17,535 stroops |

Browser proving is measured below: it needs a one-time 10 MB download.

## Full `munis_registry.prove` (Phase 2)

Measured with the local host budget in `contracts/munis_tests` (`prove_cost`): wallet auth,
walletHash (one Poseidon), policy/root/expiry/nullifier checks, Groth16 verify (inline) and
storage writes.

| Measure | Value | Share of per-tx limit |
|---|---|---|
| CPU instructions | 33,985,661 | 8.5% |
| Memory | 437,671 bytes | 1.0% |

The verify code is in the registry (not a call to `munis_verifier`), which saves a
cross-contract call and keeps one copy of the verifying key in the contract that relies on it.

| Contract | Optimized wasm |
|---|---|
| munis_registry | 32,719 bytes (128 KB limit) |
| munis_identity_verifier | 2,145 bytes |
| demo_pool | 3,451 bytes |

Note: an earlier build of munis_registry was 126 KB because `wallet_hash` went through the generic
Poseidon dispatcher, linking the parameter tables for every width. It now calls width 3 directly.

On testnet, the demo's `prove` transaction
([`e591f7b8…`](https://stellar.expert/explorer/testnet/tx/e591f7b8a1203bfad618021bad6bb6cf264102a36660007ccb2f235ffbb2fd99))
charged **2,801,993 stroops (0.28 XLM)**. Most of that is rent for the used-nullifier entry, which
is extended to the maximum TTL, and the pass entry, extended to the pass expiry (30 days).
CPU is a small part of it.

### Nullifier TTL (Phase 3)

Question: if a used nullifier's TTL runs out, can `prove` create it again and reuse the credential?

Answer: no. Archived persistent entries are not deleted. Reading one fails until it's restored,
and since Protocol 23 RPC simulation restores archived entries in a transaction's footprint
automatically. Either way the old value comes back, so `has(nullifier)` stays true. The Soroban
host in our tests behaves the same: `contracts/munis_tests/tests/archival.rs` jumps the ledger
past every TTL the registry set and the second proof still fails with `NullifierUsed`.

So the nullifier doesn't need the maximum TTL. It now lives as long as its pass plus 30 days
(after that it's archived, not gone). Fee for the demo's `prove` (30-day pass):

| Nullifier TTL | Fee charged | Tx |
|---|---|---|
| maximum (~180 days) | 2,801,993 stroops (0.28 XLM) | [`e591f7b8…`](https://stellar.expert/explorer/testnet/tx/e591f7b8a1203bfad618021bad6bb6cf264102a36660007ccb2f235ffbb2fd99) |
| pass expiry + 30 days | 1,497,242 stroops (0.15 XLM) | [`b9b07e8f…`](https://stellar.expert/explorer/testnet/tx/b9b07e8f1e0596b98bb7521a38a68c6de93254d2202c8c321fefbd6af223587a) |

What's left is mostly rent for two persistent entries (pass and nullifier) and the
minimum persistent TTL (~7 days) that every new entry pays.

## Browser proving (Phase 3)

`/bench` in the app proves the fixed example input (`circuits/examples/bench-input.json`) with
snarkjs in the browser. The public outputs are identical to the Node proof for the same input.

| Measure | Value |
|---|---|
| Download | 10.0 MB once (witness generator 3.3 MB + proving key 6.7 MB), then Cache API |
| Proving time, first run | 485 ms |
| Proving time, cached assets | 437 ms (assets load in 18 ms) |
| JS heap after proving | ~100–120 MB |
| Machine | Apple Silicon laptop, Chromium (in-app browser) |

Not measured: a mid-range laptop or a real phone. The browser's mobile emulation doesn't
throttle the CPU, so it says nothing about phone speed. snarkjs on mid-range phones is usually
3–6× slower than a laptop, which would be about 1.5–3 s, still far under the 20 s fallback threshold.
The server-side proving fallback wasn't needed.

## Production (live demo, 2026-12-19)

| | |
| --- | --- |
| Browser proving, first visit (keys not cached) | 0.57 s proof; keys 10 MB (6.7 MB zkey + 3.3 MB wasm), served with immutable caching |
| registry.prove fee | 1,688,906 stroops (0.17 XLM) |
| pool.deposit fee | 1,974,522 stroops |
| Issuer publish_root fee | 1,491,118 stroops |
| Issuer /api/health, /api/policy | 0.57 s, 0.40 s |
| Issuer /api/credential, /api/faucet | ~5 s (they wait for their testnet transaction) |

## `prove` fee on the renewal deployment (2026-12-29, browser)

First pass 370,683 stroops (0.037 XLM), renewal 292,782 (0.029 XLM). The Dec 19 production run paid
1,688,906 (0.169 XLM) for a first pass. We haven't isolated the cause of the difference.
