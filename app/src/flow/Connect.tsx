import {
	IconCoin,
	IconLogout,
	IconUserCircle,
	IconWallet,
} from "@tabler/icons-react"
import { useEffect, useState } from "react"
import { accountLink, deployment } from "../munis/config"
import { getPolicy } from "../munis/issuerApi"
import {
	accountExists,
	demoSigner,
	disconnect,
	fundWithFriendbot,
	kitSigner,
} from "../munis/signer"
import s from "./Flow.module.css"
import { short } from "./ui"
import { type Flow } from "./useFlow"

export function Connect({ flow }: { flow: Flow }) {
	const { state, update, run, busy } = flow
	const [funded, setFunded] = useState<boolean>()
	const signer = state.signer

	useEffect(() => {
		if (signer) void accountExists(signer.address).then(setFunded)
	}, [signer])

	const connect = (how: "kit" | "demo") =>
		run("Connecting…", async () => {
			const sg = how === "kit" ? await kitSigner() : demoSigner()
			const policy = state.policy ?? (await getPolicy())
			update({ signer: sg, policy })
		})

	if (!signer) {
		return (
			<>
				<p className={s.muted}>
					Testnet only. Use a wallet extension set to Testnet (Freighter, xBull,
					Hana…), or a throwaway demo wallet kept in this tab.
				</p>
				<div className={s.row}>
					<button
						className={s.btn}
						disabled={!!busy}
						onClick={() => connect("kit")}
					>
						<IconWallet size={18} stroke={1.75} /> Connect wallet
					</button>
					<button
						className={`${s.btn} ${s.ghost}`}
						disabled={!!busy}
						onClick={() => connect("demo")}
					>
						<IconUserCircle size={18} stroke={1.75} /> Use a demo wallet
					</button>
				</div>
			</>
		)
	}
	return (
		<>
			<dl className={s.kv}>
				<dt>Wallet</dt>
				<dd>
					<a
						href={accountLink(signer.address)}
						target="_blank"
						rel="noreferrer"
					>
						{short(signer.address, 8)}
					</a>{" "}
					{signer.kind === "demo" && (
						<span className={s.muted}>(demo wallet, this tab only)</span>
					)}
				</dd>
				<dt>Network</dt>
				<dd>{deployment.network}</dd>
				<dt>Account</dt>
				<dd>
					{funded === undefined ? (
						"checking…"
					) : funded ? (
						<span className={s.ok}>funded</span>
					) : (
						<span className={s.bad}>not funded yet</span>
					)}
				</dd>
			</dl>
			<div className={s.row}>
				{funded === false && (
					<button
						className={s.btn}
						disabled={!!busy}
						onClick={() =>
							run("Funding with Friendbot…", async () => {
								await fundWithFriendbot(signer.address)
								setFunded(true)
							})
						}
					>
						<IconCoin size={18} stroke={1.75} /> Fund with Friendbot
					</button>
				)}
				<button
					className={`${s.btn} ${s.ghost}`}
					disabled={!!busy}
					onClick={() =>
						run("Disconnecting…", async () => {
							await disconnect(signer)
							update({
								signer: undefined,
								issued: undefined,
								secret: undefined,
								proved: undefined,
								proveTx: undefined,
								faucetTx: undefined,
								depositTx: undefined,
							})
						})
					}
				>
					<IconLogout size={18} stroke={1.75} /> Disconnect
				</button>
			</div>
		</>
	)
}
