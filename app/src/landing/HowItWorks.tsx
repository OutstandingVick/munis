import {
	IconCoins,
	IconFingerprint,
	IconIdBadge2,
	IconShieldCheck,
} from "@tabler/icons-react"
import { useState } from "react"
import s from "./Landing.module.css"
import { LayerStack } from "./LayerStack"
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
		body: 'The SEP-57 token asks the registry "eligible?" on each transfer. Unverified wallets are refused.',
	},
]

const ICONS = STEPS.map((step) => step.icon)

export function HowItWorks() {
	const [active, setActive] = useState(0)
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
			<div className={s.layers}>
				<LayerStack icons={ICONS} active={active} />
				<ol className={s.layerList}>
					{STEPS.map(({ title, body }, i) => (
						<li
							key={title}
							className={i === active ? s.layerOn : undefined}
							onPointerEnter={() => setActive(i)}
						>
							<span className={s.layerTag}>Step {i + 1}</span>
							<h3>{title}</h3>
							<p>{body}</p>
						</li>
					))}
				</ol>
			</div>
		</Section>
	)
}
