import s from "./Landing.module.css"

// Measured on testnet; see docs/costs.md.
const STATS = [
	{ value: "0.5 s", label: "to make a proof in the browser" },
	{ value: "8.5%", label: "of Soroban's CPU limit to verify" },
	{ value: "~0.16", unit: "XLM", label: "fee for the prove transaction" },
	{ value: "0", label: "bytes of personal data on-chain" },
]

export function Stats() {
	return (
		<section className={s.stats}>
			{STATS.map(({ value, unit, label }) => (
				<div key={label}>
					<strong>
						{value}
						{unit && <small> {unit}</small>}
					</strong>
					<span>{label}</span>
				</div>
			))}
		</section>
	)
}
