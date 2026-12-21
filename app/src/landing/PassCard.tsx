import {
	IconCircleCheck,
	IconEyeOff,
	IconFingerprint,
} from "@tabler/icons-react"
import s from "./Landing.module.css"

/** What a Munis pass looks like on-chain: no name, country or birth year. */
export function PassCard() {
	return (
		<div className={s.passWrap}>
			<div className={s.pass}>
				<div className={s.passHead}>
					<span>
						<IconFingerprint size={18} /> Munis pass
					</span>
					<span className={s.passOk}>
						<IconCircleCheck size={16} /> Verified on-chain
					</span>
				</div>
				<dl className={s.passBody}>
					<dt>Policy</dt>
					<dd>Accredited · EU/UK/NG · 18+</dd>
					<dt>Wallet</dt>
					<dd>GBC6…SBS3</dd>
					<dt>Expires</dt>
					<dd>2027-01-19</dd>
					<dt>Nullifier</dt>
					<dd>1932…3918</dd>
				</dl>
				<div className={s.passFoot}>
					<IconEyeOff size={16} /> Name, country, birth year: never stored
				</div>
			</div>
		</div>
	)
}
