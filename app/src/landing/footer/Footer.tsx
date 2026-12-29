import { CloneBox } from "./CloneBox"
import s from "./Footer.module.css"
import { FooterColumn } from "./FooterColumn"
import { IconLinks } from "./IconLinks"
import { CONTRACTS, DEVELOPERS, PRODUCT } from "./links"
import { Wordmark } from "./Wordmark"

export function Footer() {
	return (
		<footer className={s.footer}>
			<div className={s.columns}>
				<FooterColumn title="Product" links={PRODUCT} />
				<FooterColumn title="Developers" links={DEVELOPERS} />
				<FooterColumn title="Contracts" links={CONTRACTS} />
				<div className={s.column}>
					<h2 className={s.title}>Clone the repo to run it yourself</h2>
					<CloneBox />
					<IconLinks />
				</div>
			</div>
			<Wordmark />
		</footer>
	)
}
