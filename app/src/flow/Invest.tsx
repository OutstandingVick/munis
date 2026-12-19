import { IconBuildingBank, IconCoins } from "@tabler/icons-react"
import { useCallback, useEffect, useState } from "react"
import * as contracts from "../munis/contracts"
import { requestTbills } from "../munis/issuerApi"
import s from "./Flow.module.css"
import { TxLink } from "./ui"
import { type Flow } from "./useFlow"

export function Invest({ flow }: { flow: Flow }) {
	const { state, update, run, busy } = flow
	const [bal, setBal] = useState<{ token: bigint; pool: bigint }>()
	const address = state.signer?.address

	const refresh = useCallback(async () => {
		if (address) setBal(await contracts.balances(address))
	}, [address])
	useEffect(() => {
		void refresh()
	}, [refresh, state.faucetTx, state.depositTx])

	return (
		<>
			<dl className={s.kv}>
				<dt>MTB in wallet</dt>
				<dd>{bal ? String(bal.token) : "…"}</dd>
				<dt>Pool shares</dt>
				<dd>{bal ? String(bal.pool) : "…"}</dd>
			</dl>
			<div className={s.row}>
				<button
					className={s.btn}
					disabled={!!busy || !!state.faucetTx}
					onClick={() =>
						run("Minting demo T-bills…", async () => {
							const { tx } = await requestTbills(address!)
							update({ faucetTx: tx })
						})
					}
				>
					<IconCoins size={18} stroke={1.75} /> Get demo T-bills
				</button>
				<button
					className={s.btn}
					disabled={!!busy || !bal || bal.token < 600n}
					onClick={() =>
						run("Depositing…", async () => {
							const { hash } = await contracts.deposit(state.signer!, 600n)
							update({ depositTx: hash })
						})
					}
				>
					<IconBuildingBank size={18} stroke={1.75} /> Deposit 600 into the pool
				</button>
			</div>
			<TxLink hash={state.faucetTx} label="token.mint (by issuer)" />
			{state.faucetTx && state.depositTx && <br />}
			<TxLink hash={state.depositTx} label="pool.deposit" />
		</>
	)
}
