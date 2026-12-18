import { contractLink, deployment } from "../munis/config"
import { Break } from "./Break"
import { ChainView } from "./ChainView"
import { Connect } from "./Connect"
import s from "./Flow.module.css"
import { Invest } from "./Invest"
import { Kyc } from "./Kyc"
import { Prove } from "./Prove"
import { Card, ErrorBox } from "./ui"
import { useFlow } from "./useFlow"

const STEPS = ["Connect", "Mock KYC", "Prove", "Invest", "Done"]

export default function FlowPage() {
	const flow = useFlow()
	const { step, busy, error } = flow
	return (
		<main className={s.page}>
			<h1>Munis</h1>
			<p className={s.lede}>
				Prove you may hold a regulated token, without putting who you are
				on-chain. A zero-knowledge pass for SEP-57 tokens on Stellar.
			</p>
			<div className={s.mock}>
				<b>Testnet demo.</b> The KYC step is a MOCK issuer: it approves whatever
				you type. Tokens have no value.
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
			{busy && <p className={s.muted}>{busy}</p>}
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
