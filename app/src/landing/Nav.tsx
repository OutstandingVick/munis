import { IconBrandGithub, IconShieldCheck } from "@tabler/icons-react"
import { Link } from "react-router-dom"
import { ThemeToggle } from "../flow/ThemeToggle"
import { DEMO, REPO, SECTIONS } from "./content"
import s from "./Landing.module.css"
import { NavMenu } from "./NavMenu"

export function Nav() {
	return (
		<nav className={s.nav}>
			<Link to="/" className={s.brand}>
				<IconShieldCheck size={24} stroke={1.75} /> Munis
			</Link>
			<div className={s.navLinks}>
				{SECTIONS.map(({ href, label }) => (
					<a key={href} href={href}>
						{label}
					</a>
				))}
			</div>
			<div className={s.navActions}>
				<ThemeToggle />
				<a className={s.iconLink} href={REPO} aria-label="Source on GitHub">
					<IconBrandGithub size={18} stroke={1.75} />
				</a>
				<Link to={DEMO} className={s.pill}>
					Try the demo
				</Link>
				<NavMenu />
			</div>
		</nav>
	)
}
