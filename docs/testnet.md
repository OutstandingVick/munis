# Testnet deployments

All on Stellar testnet (Protocol 30). Deployer: `GCL3AFJBOUJM6I5GNJZ2CAPY2SSINB7577J2TVANGEFIQJCZDXVKQ3UB`.

## munis-verifier (Phase 0, multiplier test circuit)

Reproduce: `./scripts/deploy-verifier.sh`

| What | Value |
|---|---|
| Contract ID | `CCNSXQS3DTE5I7XFY6D4SWXRYCNHNL6NFZNKMV4BAS2MR7NUENBWG2GH` |
| Wasm hash | `575a661f2eab8a9ea25191bc3d3b02b54aeaaaa6c33c0ba4eaf47555b569d0c4` |
| Upload tx | [`347092f5…`](https://stellar.expert/explorer/testnet/tx/347092f53fced5cf6fa41a028e9b0833e4d029a1309e9c0dc2402c3594d55c66) |
| Deploy tx (stores VK) | [`b33a54cd…`](https://stellar.expert/explorer/testnet/tx/b33a54cd627197deb96679127b3591a66335a5e6a41c6105696a1622b5bbdcaf) |
| `verify_proof` valid proof, c = 33 → `true` | [`a0b03a5f…`](https://stellar.expert/explorer/testnet/tx/a0b03a5f4b436d6efdf700f1918782cba135336c98712b5f783f34cf1f546ae0) |
| `verify_proof` same proof, c = 34 → `false` | [`b673173…`](https://stellar.expert/explorer/testnet/tx/b673173033dd545ba8bd17234a951dff79f14814ddba11747a672adfd171ee96) |

## OpenZeppelin RWA (SEP-57) stack (Phase 0, unmodified OZ examples)

Source: OpenZeppelin/stellar-contracts `examples/rwa` at `c7e9cc84`. Reproduce: `./scripts/deploy-rwa.sh`

| Contract | ID |
|---|---|
| Token "Munis Demo T-Bill" (MTB) | `CDR462AZT6U6BRSMKCNFP3NCUBNB74LKNZ4DVTBCRWBQTD7SW4HA22J7` |
| Identity verifier | `CA6XI55NPUG6TDFOBXEJZYCUXCA3LCFHUROONGPGB4G6X24UUJBJUJ6N` |
| Identity registry storage | `CAPPZ6IWFR424S6E54KNUBSRVELRTPA3ZMMFL7AKTBQJMWEIKKTQI3SB` |
| Claim topics and issuers | `CDFXUJR7F6BXFW5V77ZQQT5DJXUF2QFZ3GA45J2UJJPWF2BFBHZFXN2G` |
| Compliance | `CABF2S3LWPS74LEHTKIZXS3KPHMBICRDZG2MJHZXNVIHIEUU3L4JAEGK` |

- Compliance `bind_tokens`: [`de6fb66a…`](https://stellar.expert/explorer/testnet/tx/de6fb66a99f158098c987eefe3ac234ebd47af8075171c3ee2dab3283b5e0e22)
- Identity registry `bind_tokens`: [`6e73b30c…`](https://stellar.expert/explorer/testnet/tx/6e73b30c4ed09465f3ff157f33ec0d4d8ea750a39acddf1adfa0b153e73c76a8)
- `mint` to a wallet with no identity: rejected in simulation with `Error(Contract, #321)` = `IdentityNotFound`
  (the identity verifier's public registry lookup). Rejected in simulation, so there is no on-chain hash.

## munis-verifier with the eligibility circuit key (Phase 1)

Reproduce: `./scripts/deploy-eligibility-verifier.sh` (proves for example credential `alice`,
bound to the deployer wallet, policy `circuits/examples/policy.json`, expiry 1800000000).

| What | Value |
|---|---|
| Contract ID | `CDHMBSYDZDKQXFMKWXV4SD5Y53IBIO35HRFJ25DBZDYC5JBCFQZGG7HN` |
| Verifying key | `circuits/keys/verification_key.json` |
| Deploy tx | [`5eb5faaa…`](https://stellar.expert/explorer/testnet/tx/5eb5faaa26fa1e9ae375398c1f71d50d65570b6bfa1ec00ad1908767e544080a) |
| `verify_proof` real proof → `true` | [`f12c2dc0…`](https://stellar.expert/explorer/testnet/tx/f12c2dc0e32228d33be0916078186f0ba3e95fb42ecbc0de4c21b4065c48a368) |
| `verify_proof` nullifier + 1 → `false` | [`944d7684…`](https://stellar.expert/explorer/testnet/tx/944d768477e65220db11a66385a9de167010f6e992aa6a54f92fde32a88d4aa1) |

Public inputs of the verified proof:

| # | Name | Value |
|---|---|---|
| 0 | policyId | `6125876336693527329344852520649528117946116465470655642875132650890548769653` |
| 1 | walletHash (deployer) | `20736328715749033029581144806371437698274927745366855321086002264879163408251` |
| 2 | nullifier | `12563914595124956391900671856948614548261119966776699828900049495457492061417` |
| 3 | expiry | `1800000000` |
| 4 | issuerRoot | `12296476351037601110153020182892266493644625567508152853573294562178618076419` |

walletHash matches the Rust `munis_shared::wallet_hash` parity vector for the same address.

## Cost probe (Phase 1)

`CBK4IKK33CGGGF5AEEOZ72OR2CODT3FTK65FWMVXNC7ADEDFY2HYO2YC`, see docs/costs.md.
