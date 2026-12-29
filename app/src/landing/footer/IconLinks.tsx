import { IconBook, IconBrandGithub, IconWorld } from "@tabler/icons-react"
import { contractLink, deployment } from "../../munis/config"
import { REPO } from "../content"
import s from "./Footer.module.css"

const ICONS = [
	{ icon: IconBrandGithub, label: "GitHub", href: REPO },
	{ icon: IconBook, label: "README", href: `${REPO}#readme` },
	{
		icon: IconWorld,
		label: "Registry on Stellar Expert",
		href: contractLink(deployment.contracts.registry),
	},
]

export function IconLinks() {
	return (
		<div className={s.icons}>
			{ICONS.map(({ icon: Icon, label, href }) => (
				<a key={label} href={href} aria-label={label} title={label}>
					<Icon size={18} stroke={1.75} />
				</a>
			))}
		</div>
	)
}
