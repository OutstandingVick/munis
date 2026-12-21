import { IconBrandGithub, IconShieldCheck } from "@tabler/icons-react"
import { Link } from "react-router-dom"
import { contractLink, deployment } from "../munis/config"
import { DEMO, REPO } from "./content"
import s from "./Landing.module.css"

export function Footer() {
	return (
		<footer className={s.footer}>
			<div>
				<Link to="/" className={s.brand}>
					<IconShieldCheck size={22} stroke={1.75} /> Munis
				</Link>
				<p>Private eligibility for SEP-57 tokens. Testnet only.</p>
			</div>
			<nav>
				<Link to={DEMO}>Demo</Link>
				<a href={contractLink(deployment.contracts.registry)}>Registry</a>
				<a href={contractLink(deployment.contracts.token)}>Token</a>
				<a href={REPO}>
					<IconBrandGithub size={16} /> Source
				</a>
			</nav>
		</footer>
	)
}
