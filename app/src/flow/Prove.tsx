import {
	IconCircleCheck,
	IconFingerprint,
	IconRefresh,
} from "@tabler/icons-react"
import { useState } from "react"
import { deployment } from "../munis/config"
import * as contracts from "../munis/contracts"
import { MunisError } from "../munis/errors"
import { refreshPath } from "../munis/issuerApi"
import { makeProof } from "../munis/zk"
import { type Progress } from "../zk/prover"
import s from "./Flow.module.css"
import { TxLink } from "./ui"
import { type Flow } from "./useFlow"

const DAY = 86400

export function Prove({ flow }: { flow: Flow }) {
	const { state, update, run, busy } = flow
	const [dl, setDl] = useState<Progress>()

	if (state.proveTx && state.proved) {
		return (
			<>
				<p>
					<span className={s.ok}>
						<IconCircleCheck size={18} stroke={2} /> Pass issued.
					</span>{" "}
					Proof made in your browser in {(state.proved.ms / 1000).toFixed(2)} s
					and checked on-chain by the Munis registry.
				</p>
				<TxLink hash={state.proveTx} label="registry.prove" />
				<Renew flow={flow} />
			</>
		)
	}

	const go = () =>
		run("Proving…", async () => {
			const { signer, secret, issued, policy } = state
			if (!signer || !secret || !issued || !policy) return
			const expiry = Math.min(
				Math.floor(Date.now() / 1000) + 30 * DAY,
				issued.credential.credentialExpiry,
			)
			let proved = state.proved
			if (!proved) {
				try {
					proved = await makeProof({
						secret,
						issued,
						policy,
						wallet: signer.address,
						expiry,
						onProgress: setDl,
					})
				} catch (e) {
					// The circuit has no witness when the credential doesn't meet the policy.
					if (/Assert Failed/i.test(String(e))) {
						throw new MunisError(
							"NotEligible",
							"Your credential doesn't meet this policy (age, country or tier), so no proof exists. Nothing was sent on-chain.",
						)
					}
					throw e
				}
			}
			update({ proved })
			const { hash } = await contracts.prove(
				signer,
				proved.proof,
				proved.publicSignals,
			)
			update({ proveTx: hash })
		})

	const pct = dl ? Math.round((100 * dl.loaded) / Math.max(dl.total, 1)) : 0
	return (
		<>
			<p className={s.muted}>
				Your browser proves, without revealing birth year, country or tier: "a
				registered issuer approved me for policy{" "}
				{deployment.policyId.slice(0, 8)}…, for this wallet". First run
				downloads ~10 MB of proving keys (cached after). Your wallet then signs{" "}
				<code>prove</code>.
			</p>
			{busy === "Proving…" && dl && (
				<>
					<div className={s.bar}>
						<div style={{ width: `${pct}%` }} />
					</div>
					<p className={s.muted}>
						{dl.fromCache
							? "Proving keys loaded from cache"
							: `Downloading proving keys: ${pct}%`}
					</p>
				</>
			)}
			{state.proved && !state.proveTx && (
				<p className={s.muted}>
					Proof ready in {(state.proved.ms / 1000).toFixed(2)} s. Waiting for
					the wallet / network…
				</p>
			)}
			<button className={s.btn} disabled={!!busy} onClick={go}>
				<IconFingerprint size={18} stroke={1.75} />
				{state.proved ? "Submit proof again" : "Prove eligibility"}
			</button>
		</>
	)
}

/** Extends the pass by 30 days with the same credential: no new KYC, a new proof. */
function Renew({ flow }: { flow: Flow }) {
	const { state, update, run, busy } = flow
	const renew = () =>
		run("Renewing the pass…", async () => {
			const { signer, secret, issued, policy, proved } = state
			if (!signer || !secret || !issued || !policy || !proved) return
			const path = await refreshPath(issued.leaf)
			const next = await makeProof({
				secret,
				issued: { ...issued, ...path },
				policy,
				wallet: signer.address,
				expiry: Math.min(
					Number(proved.publicSignals[3]) + 30 * DAY,
					issued.credential.credentialExpiry,
				),
			})
			const { hash } = await contracts.prove(
				signer,
				next.proof,
				next.publicSignals,
			)
			update({ proved: next, renewTx: hash })
		})

	return (
		<>
			<p className={s.muted}>
				Passes last 30 days. The same wallet can extend its pass with a fresh
				proof, without going back to the issuer for KYC.
			</p>
			<div className={s.row}>
				<button className={s.preset} disabled={!!busy} onClick={renew}>
					<IconRefresh size={16} stroke={1.75} /> Renew for 30 more days
				</button>
			</div>
			{state.renewTx && (
				<TxLink hash={state.renewTx} label="registry.prove (renewal)" />
			)}
		</>
	)
}
