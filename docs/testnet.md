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

## Phase 2: full stack

Reproduce from scratch: `npm run deploy && npm run demo` (deploy ~1.5 min, demo ~1 min).
IDs are also in [`deployments/testnet.json`](../deployments/testnet.json), which the demo and frontend read.

| Contract | ID |
|---|---|
| munis_registry (verifies Groth16 inline) | `CA5HKWMLLD22I7TVZUXWDQEKNSTADRP7XICJDVBVKOQV47C6GHHJNAHH` |
| munis_identity_verifier (token → registry, example policy) | `CDWBNF6K3H7Q4ZHQFAP67X6LQ7W24T5JPB4TSLSWMO2VQQR5YAFL7KKV` |
| MTB token (OpenZeppelin RWA, unmodified) | `CAM3BLQNQZZEBDM6RM6OU4VCEAOYY6AAGUUJW3C3D46EGNBJET4NTM6V` |
| Compliance (OpenZeppelin, unmodified) | `CA7SUXHS3GPVXQZT53ZUG2W7G2OF3D2PFN37H23VS4VSS53MHN3JLZPW` |
| demo_pool | `CA2EMYDAFSLOIZM7C6PEA4FFWSXBLZZPSZBV67F6E75NF2RCUWBGRUPW` |

Admin `GCL3AFJBOUJM6I5GNJZ2CAPY2SSINB7577J2TVANGEFIQJCZDXVKQ3UB`, issuer
`GBRNLHAOJQDJRMD3HY5ETN3TILSTV4MOAUFZQDSXUNGECIICM5FCPGVE`, policy
`6125876336693527329344852520649528117946116465470655642875132650890548769653`
(18+, jurisdictions NG/GB/DE/FR/CH, tier 2+).

`npm run demo` run on this deployment (wallet A `GDIB3XBM…BVZL`, wallet B `GD5VQBMF…34ID`):

| Step | Result | Tx |
|---|---|---|
| Issuer publishes root (includes A's credential) | ok | [`08f83fe1…`](https://stellar.expert/explorer/testnet/tx/08f83fe1cb0d58ebe5e14ab20bc8d82cc8fae65ed6d18a2d92833c42e1629244) |
| A: `registry.prove` (Groth16 verified on-chain) | pass issued | [`e591f7b8…`](https://stellar.expert/explorer/testnet/tx/e591f7b8a1203bfad618021bad6bb6cf264102a36660007ccb2f235ffbb2fd99) |
| `token.mint(A, 1000)` (token asks Munis) | ok | [`88a44320…`](https://stellar.expert/explorer/testnet/tx/88a44320e79ec1ee44fde9a221e3852864f61335e55da02cbc2415eef4334103) |
| `pool.deposit(A, 600)` | ok, 600 shares | [`2bdfe2f0…`](https://stellar.expert/explorer/testnet/tx/2bdfe2f0158e7bd89ee2820d3f26d055d94c7de01669792119627ee621212a86) |
| `token.mint(B, 1000)`, B has no pass | rejected in simulation: `Error(Contract, #1)` = `NotEligible` | none (rejected before submission) |
| `token.transfer(A → B, 100)` | rejected in simulation: `Error(Contract, #1)` = `NotEligible` | none |

Earlier Phase 2 deployment (same flow, superseded): registry `CAON2MJF…YXNU`, token `CDIJKTEA…GYLA`,
prove [`caff077a…`](https://stellar.expert/explorer/testnet/tx/caff077a1b6e8befbaf3f7003ae69c11cba4628e0603471211982ccad9a98ac3),
deposit [`6155d2e8…`](https://stellar.expert/explorer/testnet/tx/6155d2e847abccbf8222a0ab4b8dd4489aba56fc137490a2779e91f387bcec83).

## Phase 3: current deployment

Redeployed twice in Phase 3: first for the nullifier TTL change, then with the issuer as the
token's manager so the hosted issuer can mint demo MTB.

| Contract | ID |
| --- | --- |
| munis_registry | `CC6KIUXAL4SI3T6PQJYEZDJMWF4WSLTMZ2GQXBJGHKNPITZEVJDAUHWK` |
| munis_identity_verifier | `CAPQ44WUZ2VKTDIWB7VTVA4GR5Q3NLXV4VVTQIM3GR3AACL4KQ6QWU75` |
| OZ compliance | `CA4X3KUZWWALQS4Z33EUKX7DVN2PRK5HYJ63C6N25I7KDQ5BPBWTGB7E` |
| MTB token (OZ RWA example) | `CDRTXXJ53W6H2BHQFFVLZ2FL4OHHZKJ5RFPKGT5VLAXSJOOD6MORMKQN` |
| demo_pool | `CCU6X6QMILXUDHPC6V4QWNQURB5XAILZTFA6JHNPCRBTHUQJDTMRY66U` |
| Issuer (token manager) | `GBRNLHAOJQDJRMD3HY5ETN3TILSTV4MOAUFZQDSXUNGECIICM5FCPGVE` |

`npm run demo` against it:

- publish_root `b63f69f11c318bbed1c8a019d8ccf107d7ef05776be2acf7c36b21d2ac3f0bea`
- registry.prove(A) `d0ea84eab2d7dcffd5727f7875874150b27ecc532f5cd7094dc4b94a35332250`
- token.mint(A, 1000) by the issuer `75c2c98849985edfd65aca34d87254b8e3badc0732c954a137ddfc7a1cb51c38`
- pool.deposit(A, 600) `037679aacfadfa3fb0478a147072489d29b343e0417e261316de4c4edbdd9a17`
- token.mint(B) and transfer A→B rejected with `Error(Contract, #1)` (NotEligible)

### Browser run (local app + local issuer, 2026-12-18)

Fresh demo wallet `GDH2TX4GQVBJQQZBI2FWP3GBZN2LIZ3VVON3NDA2YNXLSWTCEDTXZLEB`, proof made in the
browser (0.50 s), signed by the wallet in the page:

| Step | Tx | Fee (stroops) |
| --- | --- | --- |
| Issuer publishes root (POST /credential) | `6d6aafc325ca54ee972f9f1ee070c0e0b7d1fb310949cdbd97bde3b8085e21fe` | 1,307,469 |
| registry.prove (wallet-signed) | `f716bdd0b31c55c22dae7d57cc5c1daad0febf0a518e30bb0848d285ee5b35bf` | 1,499,908 |
| token.mint 1000 (POST /faucet) | `9fb35180657cd943ca8f03ec065ef14259fc794617e6a49e56253331f190568a` | 314,278 |
| pool.deposit 600 (wallet-signed) | `5f8042425d6edd5ac52261ed6019622d1c65bbd4560fd6077da477705f65d0ae` | 1,742,814 |

"Try to break it" (simulated, nothing submitted): replay → `NullifierUsed`, another wallet →
`WalletMismatch`, transfer to a wallet with no pass → `NotEligible`. An "Underage" credential
produces no proof in the browser; nothing is sent.

## Phase 4: deployment of 2026-12-18 (replaced on 2026-12-29)

Redeployed on 2026-12-18 after doc comments and clippy fixes, so the deployed wasm matches `main`.
IDs: munis_registry `CB63IKWALMTCG7Z5POCKWGA5N76YVYQ4UTU3I6UCH7J243EAIGFOW5JD`, munis_identity_verifier `CDDKOPRFYE6UUZFFI5N4QMZQDPNQVIHS5LS43ZL2NANC7XMGRDIA6XLA`, OZ compliance `CCW4ISRKVLPSERRADK3W2VFOVVYGWYQTPBWO4FO7YBWG3TNZSUY664IY`, MTB token (OZ RWA) `CBX3RDF3AGHJFBM7I4CVC7S3R477QRZB2NWAZYFIDAQ5H2CZP7C3JBWV`, demo_pool `CDO4WO7OV3PRHP4DGTQBMAFJWIWSDQONLHV7HDZD6L5NJO2DFH2S3DMQ`.

`npm run demo` against it:

- publish_root `ffe73797fa189f6e9a9b5522594129ec28cf9a6dc40440d653f3c5a0b7577f0e`
- registry.prove(A) `9da31133cb658f0f2c1455cffc8981ccbbdf77f277fd68ddde0b19f3f1ed750a`
- token.mint(A, 1000) by the issuer `f00cf7bcaa9ce5ea4522f81185b8309c4fb8372df1e1a09cd57cd1432b1b9f4d`
- pool.deposit(A, 600) `a0b69882e94d643d77559f74e1b536eedff5d1609a10d30b470df66de2a71d8f`
- token.mint(B) and transfer A→B rejected with `Error(Contract, #1)` (NotEligible)

## Live demo run (production, on the 2026-12-18 deployment)

https://usemunis.vercel.app (then munis-gilt.vercel.app) on 2026-12-19, site storage and proving-key cache cleared first.
Fresh demo wallet `GAGGGUPTUP5B4AMQLLMAYKSDPQASSSJWVTTNCO2VQAUZQCBYL3LAWPAX`, funded by Friendbot.
Proof made in the browser in 0.57 s (including the first download of the 10 MB keys, the whole flow took 43 s).

| Step | Tx | Fee (stroops) |
| --- | --- | --- |
| Issuer publishes root (POST /api/credential) | [`95285d8c8282379d8bae477c9d7c06ae7f5996bcf1240dd52ac6e965ef6461fa`](https://stellar.expert/explorer/testnet/tx/95285d8c8282379d8bae477c9d7c06ae7f5996bcf1240dd52ac6e965ef6461fa) | 1,491,118 |
| registry.prove (wallet-signed) | [`9eafb794ee7f2a47a997fbcf64f370eb70f7b88a258a4cf3c0e4ad1bdfa74a31`](https://stellar.expert/explorer/testnet/tx/9eafb794ee7f2a47a997fbcf64f370eb70f7b88a258a4cf3c0e4ad1bdfa74a31) | 1,688,906 |
| token.mint 1000 by the issuer (POST /api/faucet) | [`bd9b3a6abdb9698b5bc8962f01c3c7dedb29603b877e5c5fe8395cab4ebfc456`](https://stellar.expert/explorer/testnet/tx/bd9b3a6abdb9698b5bc8962f01c3c7dedb29603b877e5c5fe8395cab4ebfc456) | 361,324 |
| pool.deposit 600 (wallet-signed) | [`a4eca4bcd91691769a801af97f924b2d242d71b7bd52323eb061801576344e18`](https://stellar.expert/explorer/testnet/tx/a4eca4bcd91691769a801af97f924b2d242d71b7bd52323eb061801576344e18) | 1,974,522 |

Balances afterwards: 400 MTB in the wallet, 600 pool shares. "What the chain sees" showed the pass
(policy, expiry 2027-01-18, issuer, nullifier) and no personal data. "Try to break it" (simulated):
replay → `NullifierUsed`, another wallet → `WalletMismatch`, transfer to a wallet with no pass → `NotEligible`.
`npm run check:live`: all 8 checks OK. Issuer `/api/health` 0.57 s and `/api/policy` 0.40 s warm;
`/api/credential` and `/api/faucet` take ~5 s because they wait for their testnet transaction.

## Current deployment: pass renewal

Deployed on 2026-12-29. A wallet can now extend its own pass with the same credential and a later expiry
(`contracts/munis_tests/tests/renewal.rs`). IDs: [deployments/testnet.json](../deployments/testnet.json)
(registry `CCE6OU4ULUUSBWSYWJPBCAJDOIH24EMAVCHMH2WLRO45EF46JKRCRYRO`). The registry's on-chain wasm matches a build of `main`:
sha256 `32417e4b6450c5f1174fd2409ba82a09db86e4126b1fe0ea47f6f6129a05a74e`.

`npm run demo` against it:

| Step | Tx |
| --- | --- |
| publish_root | [`bc6b94ae…`](https://stellar.expert/explorer/testnet/tx/bc6b94aea22c07540c3acef53b6a601b9d8ae30d315ea0455168a31521bdb673) |
| registry.prove(A) | [`7881f9b7…`](https://stellar.expert/explorer/testnet/tx/7881f9b7faaaefb24bf070a2f260ae33e78dad0fd4483799d58e7df0d6c90593) |
| token.mint(A, 1000) by the issuer | [`66bd6dc8…`](https://stellar.expert/explorer/testnet/tx/66bd6dc8f265a409c9424637f157f33aa3f06ef23b4e5b52717e9deb3c1f92cf) |
| pool.deposit(A, 600) | [`0c6b4dd0…`](https://stellar.expert/explorer/testnet/tx/0c6b4dd0ff12eff17d42b4fb91a88637fb8fac6d18a33a1442d5fa9a72b0823f) |
| registry.prove(A), renewal | [`00fea1a5…`](https://stellar.expert/explorer/testnet/tx/00fea1a5bbdda16ec983e827cf69b59ddaf2d7dcca75b96b5445037c3eb7c43b) |

Rejected: token.mint(B) and transfer A→B with `Error(Contract, #1)` (NotEligible), and replaying A's first
proof after the renewal with `Error(Contract, #6)` (NullifierUsed).

The same flow in the browser, with the app and mock issuer running locally on 2026-12-29. Another
credential was issued before the renewal, so the renewal used a newer issuer root and a fresh path:

| Step | Tx | Fee (stroops) |
| --- | --- | --- |
| registry.prove | [`7a1c8b0a…`](https://stellar.expert/explorer/testnet/tx/7a1c8b0aff714052a28afbb5ed1c542fc332fd7fd83da82d0086dec63a184e99) | 370,683 |
| registry.prove, renewal | [`449b3af7…`](https://stellar.expert/explorer/testnet/tx/449b3af7e540ef49643482121980e362563464d8df472bfdc9cef245af56e78f) | 292,782 |
| pool.deposit 600 | [`92c0b2b8…`](https://stellar.expert/explorer/testnet/tx/92c0b2b8452697a1210cfa4db41f616e959f0f032b336003a35181849810d79e) | 424,288 |

The pass expiry moved from 30 to 60 days out (2027-02-27). "Try to break it" (simulated) still returned
`NullifierUsed`, `WalletMismatch` and `NotEligible`.
