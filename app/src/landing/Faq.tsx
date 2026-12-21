import { IconPlus } from "@tabler/icons-react"
import s from "./Landing.module.css"
import { Section } from "./Section"

const QA = [
	[
		"Is the KYC real?",
		"Not in this demo. The issuer is a mock that approves what you type, so anyone can try the flow. The proof and on-chain checks are real.",
	],
	[
		"What does the chain store?",
		"A pass per wallet and policy: expiry, issuer and a nullifier. No name, birth year, country or tier.",
	],
	[
		"Where is the proof checked?",
		"In the Munis registry contract on Soroban, with Groth16 over BN254. There is no off-chain verifier to trust.",
	],
	[
		"Can a pass be revoked?",
		"Yes. The issuer can revoke a wallet's pass; its nullifier stays used, so the same credential can't prove again. Passes also expire.",
	],
	[
		"Is it on mainnet?",
		"No. Munis runs on Stellar testnet. The trusted setup has one contributor so far.",
	],
]

export function Faq() {
	return (
		<Section id="faq" label="FAQ" title="Questions, answered.">
			<div className={s.faq}>
				{QA.map(([q, a]) => (
					<details key={q}>
						<summary>
							{q} <IconPlus size={20} stroke={1.5} />
						</summary>
						<p>{a}</p>
					</details>
				))}
			</div>
		</Section>
	)
}
