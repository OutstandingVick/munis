import { IconCopy, IconSend, IconUserShare } from "@tabler/icons-react"
import s from "./Landing.module.css"
import { Section } from "./Section"

const ATTACKS = [
	{
		icon: IconCopy,
		title: "Replay a proof",
		error: "NullifierUsed",
		body: "Each credential gets one pass per policy. The nullifier is stored; a second submit fails.",
	},
	{
		icon: IconUserShare,
		title: "Lend a proof to a friend",
		error: "WalletMismatch",
		body: "The proof is bound to a hash of the wallet address. Another wallet can't use it.",
	},
	{
		icon: IconSend,
		title: "Send to an unverified wallet",
		error: "NotEligible",
		body: "The token asks the registry on every transfer. No pass, no tokens.",
	},
]

export function Attacks() {
	return (
		<Section
			label="Tested on testnet"
			title={
				<>
					Try to <span className={s.serif}>break</span> it.
				</>
			}
			lede="The demo lets you run each attack yourself. The contract's real error comes back."
		>
			<div className={s.grid3}>
				{ATTACKS.map(({ icon: Icon, title, error, body }) => (
					<article key={title} className={s.tile}>
						<Icon size={26} stroke={1.5} />
						<h3>{title}</h3>
						<p>{body}</p>
						<code className={s.blocked}>Blocked · {error}</code>
					</article>
				))}
			</div>
		</Section>
	)
}
