import { IconArrowRight, IconBook } from "@tabler/icons-react"
import { Link } from "react-router-dom"
import { HashField } from "../HashField"
import { DEMO, REPO } from "./content"
import s from "./Landing.module.css"
import { PassCard } from "./PassCard"

export function Hero() {
	return (
		<header className={s.hero}>
			<HashField className={s.field} />
			<div>
				<div className={s.eyebrow}>Zero-knowledge compliance for Stellar</div>
				<h1 className={s.display}>
					Regulated tokens, <span className={s.serif}>private</span> investors.
				</h1>
				<p className={s.heroLede}>
					Munis lets a wallet prove it passed KYC for a SEP-57 token without
					putting who it is on-chain. The proof is made in the browser and
					checked by a Soroban contract.
				</p>
				<div className={s.ctaRow}>
					<Link to={DEMO} className={s.pill}>
						Try the live demo <IconArrowRight size={18} />
					</Link>
					<a href={REPO} className={`${s.pill} ${s.pillGhost}`}>
						<IconBook size={18} /> Read the code
					</a>
				</div>
			</div>
			<PassCard />
		</header>
	)
}
