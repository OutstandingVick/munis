import { IconDownload, IconIdBadge2 } from "@tabler/icons-react"
import { useState } from "react"
import { COUNTRIES } from "../munis/config"
import { requestCredential } from "../munis/issuerApi"
import { commitment, newSecret } from "../munis/zk"
import s from "./Flow.module.css"
import { TxLink } from "./ui"
import { type Flow } from "./useFlow"

const PRESETS = {
	"Eligible fund desk": { birthYear: 1990, jurisdiction: 566, tier: 2 },
	Underage: { birthYear: 2012, jurisdiction: 826, tier: 2 },
	"Blocked country": { birthYear: 1985, jurisdiction: 840, tier: 3 },
} as const

export function Kyc({ flow }: { flow: Flow }) {
	const { state, update, run, busy } = flow
	const [preset, setPreset] = useState<keyof typeof PRESETS | undefined>(
		"Eligible fund desk",
	)
	const [facts, setFacts] = useState<{
		birthYear: number
		jurisdiction: number
		tier: number
	}>({ ...PRESETS["Eligible fund desk"] })

	if (state.issued) {
		const c = state.issued.credential
		return (
			<>
				<dl className={s.kv}>
					<dt>Approved facts</dt>
					<dd>
						born {c.birthYear},{" "}
						{COUNTRIES.find((x) => x.code === c.jurisdiction)?.name}, tier{" "}
						{c.tier}
					</dd>
					<dt>Leaf index</dt>
					<dd>{state.issued.leafIndex}</dd>
					<dt>Issuer root</dt>
					<dd>
						<TxLink hash={state.issued.publishTx} label="Published on-chain" />
					</dd>
				</dl>
				<p className={s.muted}>
					Your credential secret stays in this browser. The issuer only saw
					Poseidon(secret).{" "}
					<button className={s.preset} onClick={() => exportSecret(state)}>
						<IconDownload size={16} stroke={1.75} /> Export credential
					</button>
				</p>
			</>
		)
	}

	const pick = (name: keyof typeof PRESETS) => {
		setPreset(name)
		setFacts({ ...PRESETS[name] })
	}
	const set = (k: keyof typeof facts) => (e: { target: { value: string } }) => {
		setPreset(undefined)
		setFacts((f) => ({ ...f, [k]: Number(e.target.value) }))
	}

	return (
		<>
			<p className={s.muted}>
				Mock KYC: the demo issuer approves whatever you enter. The policy wants
				born {state.policy?.maxBirthYear} or earlier, tier{" "}
				{state.policy?.minTier}+, and one of{" "}
				{state.policy?.jurisdictions
					.map((j) => COUNTRIES.find((c) => c.code === j)?.name)
					.join(", ")}
				.
			</p>
			<div className={s.row}>
				{(Object.keys(PRESETS) as (keyof typeof PRESETS)[]).map((p) => (
					<button
						key={p}
						className={s.preset}
						aria-pressed={preset === p}
						onClick={() => pick(p)}
					>
						{p}
					</button>
				))}
			</div>
			<div className={s.form}>
				<label>
					Birth year
					<input
						type="number"
						value={facts.birthYear}
						onChange={set("birthYear")}
					/>
				</label>
				<label>
					Country
					<select value={facts.jurisdiction} onChange={set("jurisdiction")}>
						{COUNTRIES.map((c) => (
							<option key={c.code} value={c.code}>
								{c.name}
							</option>
						))}
					</select>
				</label>
				<label>
					Investor tier
					<select value={facts.tier} onChange={set("tier")}>
						<option value={1}>1 · retail</option>
						<option value={2}>2 · professional</option>
						<option value={3}>3 · institutional</option>
					</select>
				</label>
			</div>
			<button
				className={s.btn}
				disabled={!!busy}
				onClick={() =>
					run(
						"Issuing credential and publishing the issuer root…",
						async () => {
							const secret = newSecret()
							const issued = await requestCredential(
								facts,
								await commitment(secret),
							)
							update({ secret, issued })
						},
					)
				}
			>
				<IconIdBadge2 size={18} stroke={1.75} /> Get credential
			</button>
		</>
	)
}

function exportSecret(state: Flow["state"]) {
	const blob = new Blob(
		[
			JSON.stringify(
				{
					warning: "Keep private. Anyone with this file can prove as you.",
					secret: String(state.secret),
					...state.issued,
				},
				null,
				2,
			),
		],
		{ type: "application/json" },
	)
	const a = document.createElement("a")
	a.href = URL.createObjectURL(blob)
	a.download = "munis-credential.json"
	a.click()
	URL.revokeObjectURL(a.href)
}
