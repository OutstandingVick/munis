import { IconArrowRight, IconBrandGithub } from "@tabler/icons-react"
import { Link } from "react-router-dom"
import { DEMO, REPO } from "./content"
import s from "./Landing.module.css"

export function Cta() {
	return (
		<section className={s.cta}>
			<h2 className={s.h2}>
				See it work in <span className={s.serif}>two</span> minutes.
			</h2>
			<p className={s.sectionLede}>
				No wallet needed: the demo makes a throwaway testnet wallet in your
				tab.
			</p>
			<div className={s.ctaRow}>
				<Link to={DEMO} className={s.pill}>
					Start the demo <IconArrowRight size={18} />
				</Link>
				<a href={REPO} className={`${s.pill} ${s.pillGhost}`}>
					<IconBrandGithub size={18} /> GitHub
				</a>
			</div>
		</section>
	)
}
