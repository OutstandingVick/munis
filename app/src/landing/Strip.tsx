import {
	IconBinaryTree,
	IconCertificate,
	IconCpu,
	IconStar,
} from "@tabler/icons-react"
import s from "./Landing.module.css"

const ITEMS = [
	{ icon: IconStar, label: "Built on Stellar Soroban" },
	{ icon: IconCertificate, label: "SEP-57 / OpenZeppelin RWA" },
	{ icon: IconCpu, label: "Groth16 verified on-chain" },
	{ icon: IconBinaryTree, label: "Poseidon Merkle credentials" },
]

export function Strip() {
	return (
		<ul className={s.strip}>
			{ITEMS.map(({ icon: Icon, label }) => (
				<li key={label}>
					<Icon size={18} stroke={1.5} /> {label}
				</li>
			))}
		</ul>
	)
}
