import { IconBrandGithub, IconFlask, IconLoader2 } from "@tabler/icons-react"
import { Link } from "react-router-dom"
import { HashField } from "../HashField"
import { LogoMark } from "../Logo"
import { contractLink, deployment } from "../munis/config"
import { Break } from "./Break"
import { ChainView } from "./ChainView"
import { Connect } from "./Connect"
import s from "./Flow.module.css"
import { Invest } from "./Invest"
import { Kyc } from "./Kyc"
import { Prove } from "./Prove"
import { ThemeToggle } from "./ThemeToggle"
import { Card, ErrorBox } from "./ui"
import { useFlow } from "./useFlow"

const STEPS = ["Connect", "Mock KYC", "Prove", "Invest", "Done"]

export default function FlowPage() {
	const flow = useFlow()
	const { step, busy, error } = flow
	return (
		<main className={s.page}>
			<nav className={s.nav}>
				<Link to="/" className={s.brand}>
					<LogoMark size={24} /> munis
				</Link>
				<div className={s.navActions}>
					<ThemeToggle />
					<a
						className={s.navLink}
						href="https://github.com/OutstandingVick/munis"
						target="_blank"
						rel="noreferrer"
					>
						<IconBrandGithub size={16} stroke={1.75} /> Source
					</a>
				</div>
			</nav>
			<header className={s.hero}>
				<HashField className={s.field} />
				<div className={s.eyebrow}>Zero-knowledge · SEP-57 · Stellar</div>
				<h1>
					Prove you&apos;re <span className={s.serif}>eligible</span>, not who
					you are.
				</h1>
				<p className={s.lede}>
					A zero-knowledge pass for regulated tokens on Stellar. Your browser
					makes the proof; the chain checks it and learns nothing about you.
				</p>
			</header>
			<div className={s.mock}>
				<IconFlask size={18} stroke={1.75} />
				<span>
					<b>Testnet demo.</b> The KYC step is a MOCK issuer: it approves
					whatever you type. Tokens have no value.
				</span>
			</div>
			<ol className={s.steps}>
				{STEPS.map((name, i) => (
					<li
						key={name}
						className={i === step ? s.now : i < step ? s.past : ""}
					>
						{i + 1}. {name}
					</li>
				))}
			</ol>
			{busy && (
				<p className={s.busy} role="status">
					<IconLoader2 size={16} className={s.spin} /> {busy}
				</p>
			)}
			<ErrorBox error={error} />
			<Card
				n={1}
				title="Connect a testnet wallet"
				active={step === 0}
				done={step > 0}
			>
				<Connect flow={flow} />
			</Card>
			<Card
				n={2}
				title="Get a credential (mock KYC)"
				active={step === 1}
				done={step > 1}
			>
				<Kyc flow={flow} />
			</Card>
			<Card
				n={3}
				title="Prove eligibility in your browser"
				active={step === 2}
				done={step > 2}
			>
				<Prove flow={flow} />
			</Card>
			<Card
				n={4}
				title="Get T-bills and deposit"
				active={step === 3}
				done={step > 3}
			>
				<Invest flow={flow} />
			</Card>
			<Card n={5} title="What the chain sees" active done={false}>
				<ChainView flow={flow} />
			</Card>
			<Card n={6} title="Try to break it" active={step >= 3} done={false}>
				<Break flow={flow} />
			</Card>
			<p className={s.footer}>
				Registry{" "}
				<a href={contractLink(deployment.contracts.registry)}>
					{deployment.contracts.registry.slice(0, 8)}…
				</a>{" "}
				· Token{" "}
				<a href={contractLink(deployment.contracts.token)}>
					{deployment.contracts.token.slice(0, 8)}…
				</a>{" "}
				· <a href="https://github.com/OutstandingVick/munis">Source</a>
			</p>
		</main>
	)
}
