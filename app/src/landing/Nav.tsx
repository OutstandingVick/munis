import { IconBrandGithub, IconShieldCheck } from "@tabler/icons-react"
import { Link } from "react-router-dom"
import { ThemeToggle } from "../flow/ThemeToggle"
import { DEMO, REPO } from "./content"
import s from "./Landing.module.css"

export function Nav() {
	return (
		<nav className={s.nav}>
			<Link to="/" className={s.brand}>
				<IconShieldCheck size={24} stroke={1.75} /> Munis
			</Link>
			<div className={s.navLinks}>
				<a href="#how">How it works</a>
				<a href="#why">Why Munis</a>
				<a href="#builders">For builders</a>
				<a href="#faq">FAQ</a>
			</div>
			<div className={s.navActions}>
				<ThemeToggle />
				<a className={s.iconLink} href={REPO} aria-label="Source on GitHub">
					<IconBrandGithub size={18} stroke={1.75} />
				</a>
				<Link to={DEMO} className={s.pill}>
					Try the demo
				</Link>
			</div>
		</nav>
	)
}
