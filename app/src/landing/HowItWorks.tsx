import {
	IconCoins,
	IconFingerprint,
	IconIdBadge2,
	IconShieldCheck,
} from "@tabler/icons-react"
import s from "./Landing.module.css"
import { Section } from "./Section"

const STEPS = [
	{
		icon: IconIdBadge2,
		title: "Get a credential",
		body: "A KYC provider checks you once and adds a hidden leaf to its Merkle tree. Only the root goes on-chain.",
	},
	{
		icon: IconFingerprint,
		title: "Prove in the browser",
		body: "Your browser makes a Groth16 proof in about half a second: this wallet meets the policy. Nothing else.",
	},
	{
		icon: IconShieldCheck,
		title: "Verify on Soroban",
		body: "The Munis registry checks the proof, the issuer root, expiry and a nullifier, then records a pass.",
	},
	{
		icon: IconCoins,
		title: "Hold the token",
		body: "The SEP-57 token asks the registry \"eligible?\" on each transfer. Unverified wallets are refused.",
	},
]

export function HowItWorks() {
	return (
		<Section
			id="how"
			label="How it works"
			title={
				<>
					Four steps, <span className={s.serif}>zero</span> personal data
					on-chain.
				</>
			}
		>
			<ol className={s.steps}>
				{STEPS.map(({ icon: Icon, title, body }, i) => (
					<li key={title}>
						<span className={s.stepNum}>{String(i + 1).padStart(2, "0")}</span>
						<Icon size={24} stroke={1.5} />
						<h3>{title}</h3>
						<p>{body}</p>
					</li>
				))}
			</ol>
		</Section>
	)
}
