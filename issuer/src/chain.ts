// Minimal Soroban helpers: simulate a view, or sign and submit as the issuer.
import { Address, Contract, Keypair, TransactionBuilder, nativeToScVal, rpc, scValToNative, xdr } from "@stellar/stellar-sdk"
import type { Deployment } from "./config.js"

export const addr = (a: string) => new Address(a).toScVal()
export const u256 = (v: string | bigint) => nativeToScVal(BigInt(v), { type: "u256" })
export const i128 = (v: bigint) => nativeToScVal(v, { type: "i128" })

export class Chain {
	readonly server: rpc.Server
	private queue: Promise<unknown> = Promise.resolve()
	constructor(
		private d: Deployment,
		private signer: Keypair,
	) {
		this.server = new rpc.Server(d.rpcUrl)
	}

	async view<T>(contractId: string, method: string, ...args: xdr.ScVal[]): Promise<T> {
		const source = await this.server.getAccount(this.signer.publicKey())
		const tx = new TransactionBuilder(source, { fee: "100", networkPassphrase: this.d.networkPassphrase })
			.addOperation(new Contract(contractId).call(method, ...args))
			.setTimeout(30)
			.build()
		const sim = await this.server.simulateTransaction(tx)
		if (rpc.Api.isSimulationError(sim)) throw new ContractCallError(method, sim.error)
		return scValToNative(sim.result!.retval) as T
	}

	/** Sign and submit as the issuer. Calls are serialized so sequence numbers never collide. */
	send(contractId: string, method: string, ...args: xdr.ScVal[]): Promise<{ hash: string }> {
		const run = async () => {
			const source = await this.server.getAccount(this.signer.publicKey())
			const tx = new TransactionBuilder(source, { fee: "1000000", networkPassphrase: this.d.networkPassphrase })
				.addOperation(new Contract(contractId).call(method, ...args))
				.setTimeout(60)
				.build()
			let prepared
			try {
				prepared = await this.server.prepareTransaction(tx)
			} catch (e) {
				throw new ContractCallError(method, String(e))
			}
			prepared.sign(this.signer)
			const sent = await this.server.sendTransaction(prepared)
			if (sent.status === "ERROR") throw new ContractCallError(method, "rejected by the network")
			const done = await this.server.pollTransaction(sent.hash, { attempts: 30 })
			if (done.status !== "SUCCESS") throw new ContractCallError(method, `transaction ${done.status}`)
			return { hash: sent.hash }
		}
		const p = this.queue.then(run, run)
		this.queue = p.catch(() => undefined)
		return p
	}
}

export class ContractCallError extends Error {
	constructor(
		readonly method: string,
		readonly detail: string,
	) {
		const code = detail.match(/Error\(Contract, #(\d+)\)/)?.[1]
		super(`${method} failed${code ? ` (contract error #${code})` : ""}`)
	}
	get contractCode(): number | undefined {
		const m = this.detail.match(/Error\(Contract, #(\d+)\)/)
		return m ? Number(m[1]) : undefined
	}
}
