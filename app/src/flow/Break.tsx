import { Keypair } from "@stellar/stellar-sdk"
import {
	IconAlertTriangle,
	IconHammer,
	IconShieldCheck,
} from "@tabler/icons-react"
import { useState } from "react"
import * as contracts from "../munis/contracts"
import { explain, type MunisError } from "../munis/errors"
import s from "./Flow.module.css"
import { type Flow } from "./useFlow"

type Result = { ok: boolean; error?: MunisError }

/** Each attack is simulated (nothing is submitted); the contract's real error comes back. */
export function Break({ flow }: { flow: Flow }) {
	const { state } = flow
	const [results, setResults] = useState<Record<string, Result>>({})
	const [running, setRunning] = useState<string>()
	const ready = !!(state.signer && state.proved && state.proveTx)

	const attempt = async (
		key: string,
		fn: () => Promise<unknown>,
		where: "registry" | "token",
	) => {
		setRunning(key)
		try {
			await fn()
			setResults((r) => ({ ...r, [key]: { ok: true } }))
		} catch (e) {
			setResults((r) => ({
				...r,
				[key]: { ok: false, error: explain(e, where) },
			}))
		} finally {
			setRunning(undefined)
		}
	}

	const stranger = Keypair.random().publicKey()
	const attacks = [
		{
			key: "replay",
			title: "Reuse my proof (replay)",
			what: "Submit the same proof again for this wallet.",
			expect: "NullifierUsed",
			run: () =>
				contracts.simulateProve(
					state.signer!,
					state.signer!.address,
					state.proved!.proof,
					state.proved!.publicSignals,
				),
			where: "registry" as const,
		},
		{
			key: "steal",
			title: "Use my proof for another wallet",
			what: "Claim the pass for a different address with this proof.",
			expect: "WalletMismatch",
			run: () =>
				contracts.simulateProve(
					state.signer!,
					stranger,
					state.proved!.proof,
					state.proved!.publicSignals,
				),
			where: "registry" as const,
		},
		{
			key: "transfer",
			title: "Send T-bills to an unverified wallet",
			what: "Transfer 1 MTB to a fresh address with no pass.",
			expect: "NotEligible",
			run: () => contracts.simulateTransfer(state.signer!, stranger, 1n),
			where: "token" as const,
		},
	]

	if (!ready)
		return <p className={s.muted}>Prove first, then try to break it.</p>
	return (
		<ul className={s.checks}>
			{attacks.map((a) => {
				const r = results[a.key]
				return (
					<li key={a.key}>
						<div className={s.row}>
							<b>{a.title}</b>
							<button
								className={s.preset}
								disabled={!!running}
								onClick={() => attempt(a.key, a.run, a.where)}
							>
								<IconHammer size={16} stroke={1.75} />
								{running === a.key ? "Trying…" : "Try it"}
							</button>
						</div>
						<div className={s.muted}>
							{a.what} Expected: <code>{a.expect}</code>
						</div>
						{r &&
							(r.ok ? (
								<div className={s.bad}>
									<IconAlertTriangle size={16} /> It went through. That should
									not happen.
								</div>
							) : (
								<div className={r.error?.name === a.expect ? s.ok : s.bad}>
									<IconShieldCheck size={16} /> Blocked: {r.error?.message}{" "}
									<code>{r.error?.name}</code>
								</div>
							))}
					</li>
				)
			})}
		</ul>
	)
}
