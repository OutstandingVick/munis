import { Link } from "react-router-dom"
import s from "./Footer.module.css"
import { type FooterLink } from "./links"

export function FooterColumn({
	title,
	links,
}: {
	title: string
	links: FooterLink[]
}) {
	return (
		<nav className={s.column} aria-label={title}>
			<h2 className={s.title}>{title}</h2>
			<ul className={s.links}>
				{links.map(({ label, href }) => (
					<li key={label}>
						{href.startsWith("/") ? (
							<Link to={href}>{label}</Link>
						) : (
							<a href={href}>{label}</a>
						)}
					</li>
				))}
			</ul>
		</nav>
	)
}
