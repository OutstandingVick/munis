import {
	IconBuildingBank,
	IconBuildingStore,
	IconWallet,
} from "@tabler/icons-react"
import s from "./Landing.module.css"
import { Section } from "./Section"

const CASES = [
	{
		icon: IconBuildingBank,
		who: "Token issuers",
		body: "Issue T-bills, funds or real estate on Stellar with KYC rules enforced by the token, without publishing your holder list.",
	},
	{
		icon: IconBuildingStore,
		who: "Fund desks & treasuries",
		body: "Hold tokenized assets without telling the market who you are. Give each wallet its own credential and nothing on-chain ties them to one identity.",
	},
	{
		icon: IconWallet,
		who: "Wallets & KYC providers",
		body: "Issue one credential and let users prove it for any token's policy: age, country set and investor tier.",
	},
]

export function UseCases() {
	return (
		<Section
			label="Who it's for"
			title={
				<>
					Built for <span className={s.serif}>regulated</span> money.
				</>
			}
		>
			<div className={s.cases}>
				{CASES.map(({ icon: Icon, who, body }) => (
					<article key={who}>
						<span className={s.caseIcon}>
							<Icon size={22} stroke={1.5} />
						</span>
						<h3>{who}</h3>
						<p>{body}</p>
					</article>
				))}
			</div>
		</Section>
	)
}
