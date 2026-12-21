import { IconEye, IconLink, IconUserX } from "@tabler/icons-react"
import s from "./Landing.module.css"
import { Section } from "./Section"

const PAINS = [
	{
		icon: IconEye,
		title: "Identity in public state",
		body: "Standard SEP-57 tokens keep an identity registry on-chain: each wallet maps to a record with its country, readable by anyone.",
	},
	{
		icon: IconLink,
		title: "Every wallet links back",
		body: "Use five wallets and all five point at the same identity. Portfolio, counterparties and history join up.",
	},
	{
		icon: IconUserX,
		title: "Investors stay away",
		body: "Funds and treasuries will not hold tokenized assets if doing so publishes who they are and what they own.",
	},
]

export function Problem() {
	return (
		<Section
			id="why"
			label="The problem"
			title={
				<>
					Compliance shouldn&apos;t mean{" "}
					<span className={s.serif}>exposure</span>.
				</>
			}
			lede="Regulated tokens must check who holds them. Today that check leaks the holder's identity to everyone."
		>
			<div className={s.grid3}>
				{PAINS.map(({ icon: Icon, title, body }) => (
					<article key={title} className={s.tile}>
						<Icon size={26} stroke={1.5} />
						<h3>{title}</h3>
						<p>{body}</p>
					</article>
				))}
			</div>
		</Section>
	)
}
