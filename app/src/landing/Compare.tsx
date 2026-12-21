import { IconCheck, IconX } from "@tabler/icons-react"
import s from "./Landing.module.css"
import { Section } from "./Section"

const ROWS: [string, boolean, boolean][] = [
	["Wallet mapped to an identity record", true, false],
	["Country readable by anyone", true, false],
	["Wallets linkable to each other", true, false],
	["Transfer checks enforced by the token", true, true],
	["Personal data in contract storage", true, false],
]

export function Compare() {
	return (
		<Section
			label="What the chain sees"
			title={
				<>
					Same rules. <span className={s.serif}>Far</span> less data.
				</>
			}
			lede="Munis plugs into the OpenZeppelin RWA token as its identity verifier. The token code is unchanged."
		>
			<div className={s.table}>
				<div className={s.tableHead}>
					<span />
					<span>Standard SEP-57</span>
					<span className={s.tableUs}>Munis</span>
				</div>
				{ROWS.map(([label, std, us]) => (
					<div key={label} className={s.tableRow}>
						<span>{label}</span>
						<Mark on={std} />
						<Mark on={us} us />
					</div>
				))}
			</div>
		</Section>
	)
}

const Mark = ({ on, us }: { on: boolean; us?: boolean }) => (
	<span className={us ? s.tableUs : undefined}>
		{on ? <IconCheck size={18} /> : <IconX size={18} />}
	</span>
)
