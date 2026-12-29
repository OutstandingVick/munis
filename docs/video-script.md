# Munis demo video script (2:00)

Record the live demo (/app) in a fresh browser profile at 1280×800, zoom 110%. Have stellar.expert open in a
second tab. Do one dry run first so the proving keys are cached, then clear site data
(so the recording shows the real first-visit download) or keep them cached (faster). Say which you did.

| Time | On screen | Voiceover |
| --- | --- | --- |
| 0:00–0:15 | The OZ identity registry contract on stellar.expert (link from "What the chain sees", left column). | "Regulated tokens on Stellar use SEP-57. Every holder is checked against an on-chain identity registry, which links their wallet to an identity and a country anyone can read. For an institution, that publishes its book." |
| 0:15–0:30 | Munis home page, then the architecture diagram in the README. | "Munis is a zero-knowledge identity verifier for SEP-57. The issuer keeps KYC off-chain and publishes a Merkle root. Holders prove they meet the policy, and the standard OpenZeppelin token asks Munis instead of a public registry." |
| 0:30–0:40 | Click **Use a demo wallet**, then **Fund with Friendbot**. | "This is a throwaway testnet wallet, so anyone can try it." |
| 0:40–0:50 | Pick **Eligible fund desk**, click **Get credential**. Point at the mock banner. | "The KYC issuer here is a mock. It approves my facts and publishes a new root on-chain. My secret never leaves the browser." |
| 0:50–1:08 | Click **Prove eligibility**. Let the progress bar and the time show. Click the registry.prove link, then **Renew for 30 more days**. | "My browser proves I'm over eighteen, in an allowed country and a professional investor, bound to this wallet. That took about half a second. The registry verifies the Groth16 proof on-chain. When the pass runs low, the same wallet renews it with a new proof, no new KYC." |
| 1:08–1:22 | Click **Get demo T-bills**, then **Deposit 600 into the pool**. Show balances 400 / 600. | "Now the token lets me receive T-bills and deposit them into a pool. The token is the unmodified OpenZeppelin RWA contract." |
| 1:22–1:40 | Scroll to **What the chain sees**. Hover each side. Open the prove tx on stellar.expert. | "Side by side: standard SEP-57 stores an identity and a country per wallet. Munis stores a pass: a policy, an expiry, an issuer and a nullifier. No birth year, no country, no name." |
| 1:40–1:55 | **Try to break it**: click the three **Try it** buttons in turn. | "Replaying my proof fails with NullifierUsed. Using it for another wallet fails with WalletMismatch. Sending T-bills to an unverified wallet fails with NotEligible, straight from the token." |
| 1:55–2:00 | README top: live link and repo URL. | "Built on 2026 Stellar: BN254 and Poseidon host functions, SDK 30, OpenZeppelin RWA. Open source. Link below." |

Notes:
- Everything said is shown on screen; no claims about mainnet, real KYC or audits.
- If proving shows longer than 0.5 s on the recording machine, say the number you see.
