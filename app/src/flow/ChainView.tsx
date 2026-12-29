import { IconEye, IconEyeOff } from "@tabler/icons-react"
import { useEffect, useState } from "react"
import { contractLink, deployment, STANDARD_SEP57 } from "../munis/config"
import * as contracts from "../munis/contracts"
import s from "./Flow.module.css"
import { TxLink, short } from "./ui"
import { type Flow } from "./useFlow"

type Pass = { expiry: bigint; issuer: string; nullifier: bigint }

export function ChainView({ flow }: { flow: Flow }) {
	const { state } = flow
	const [pass, setPass] = useState<Pass>()
	useEffect(() => {
		if (state.signer && state.proveTx)
			void contracts
				.getPass(state.signer.address)
				.then((p) => setPass(p as Pass | undefined))
	}, [state.signer, state.proveTx, state.renewTx])

	const L = ({ id, children }: { id: string; children: string }) => (
		<a href={contractLink(id)} target="_blank" rel="noreferrer">
			{children}
		</a>
	)

	return (
		<div className={s.compare}>
			<div>
				<h3>
					<IconEye size={18} stroke={1.75} /> Standard SEP-57 (OpenZeppelin RWA)
				</h3>
				<ul>
					<li>
						<L id={STANDARD_SEP57.identityRegistry}>Identity registry</L> maps
						your wallet to an identity record with your <b>country</b>, readable
						by anyone.
					</li>
					<li>
						<L id={STANDARD_SEP57.claimTopicsAndIssuers}>Claim issuers</L>{" "}
						attach KYC claims to that identity.
					</li>
					<li>Every wallet you use links back to the same identity.</li>
					<li>
						<L id={STANDARD_SEP57.token}>Phase 0 token</L> checks it on each
						transfer.
					</li>
				</ul>
			</div>
			<div>
				<h3>
					<IconEyeOff size={18} stroke={1.75} /> Munis
				</h3>
				{pass ? (
					<ul>
						<li>
							A pass for policy <code>{deployment.policyId.slice(0, 10)}…</code>{" "}
							in the <L id={deployment.contracts.registry}>registry</L>
						</li>
						<li>
							expiry{" "}
							{new Date(Number(pass.expiry) * 1000).toISOString().slice(0, 10)}
						</li>
						<li>issuer {short(pass.issuer)}</li>
						<li>
							nullifier <code>{String(pass.nullifier).slice(0, 12)}…</code>{" "}
							(stops reuse, links to nothing)
						</li>
						<li>
							No birth year, country or tier.{" "}
							<TxLink
								hash={state.renewTx ?? state.proveTx}
								label="the prove tx"
							/>
						</li>
					</ul>
				) : (
					<ul>
						<li>A pass: policy id, expiry, issuer, nullifier.</li>
						<li>No birth year, country, tier or name.</li>
						<li>
							The <L id={deployment.contracts.token}>MTB token</L> asks the
							registry "eligible?" on each transfer.
						</li>
						<li className={s.muted}>Prove above to see your own pass here.</li>
					</ul>
				)}
			</div>
		</div>
	)
}
