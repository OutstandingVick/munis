import s from "./Footer.module.css"
import { FooterColumn } from "./FooterColumn"
import { CONTRACTS, DEVELOPERS, PRODUCT } from "./links"

export function Footer() {
	return (
		<footer className={s.footer}>
			<div className={s.columns}>
				<FooterColumn title="Product" links={PRODUCT} />
				<FooterColumn title="Developers" links={DEVELOPERS} />
				<FooterColumn title="Contracts" links={CONTRACTS} />
			</div>
		</footer>
	)
}
