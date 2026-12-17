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
