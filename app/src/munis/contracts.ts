// Typed contract calls (generated clients in app-lib/clients) for one signer.
import { Client as Registry } from "munis-registry"
import { Client as Pool } from "demo-pool"
import { Client as Token } from "mtb-token"
import { deployment } from "./config"
import { explain, type Where } from "./errors"
import type { Signer } from "./signer"
import { toContractProof, type Groth16Proof } from "./zk"

const base = {
	networkPassphrase: deployment.networkPassphrase,
	rpcUrl: deployment.rpcUrl,
}
const POLICY = BigInt(deployment.policyId)
const { registry: REGISTRY, pool: POOL, token: TOKEN } = deployment.contracts

function clients(signer?: Signer) {
	const o = { ...base, publicKey: signer?.address, signTransaction: signer?.signTransaction }
	return {
		registry: new Registry({ ...o, contractId: REGISTRY }),
		pool: new Pool({ ...o, contractId: POOL }),
		token: new Token({ ...o, contractId: TOKEN }),
	}
}

/** The parts of a generated client's AssembledTransaction used here (structural, so the
 * generated clients' own copy of stellar-sdk doesn't have to match the app's). */
type Tx<T> = {
	simulation?: unknown
	result: T
	signAndSend(): Promise<{ sendTransactionResponse?: { hash: string }; result: T }>
}
type RustResult = { isErr(): boolean; unwrapErr(): { message: string } }

/** Throw a named MunisError if simulation failed or returned a contract Err. */
function check<T>(tx: Tx<T>, where: Where): T {
	const sim = tx.simulation as { error?: string } | undefined
	if (sim?.error) throw explain(new Error(sim.error), where)
	const r = tx.result as unknown
	if (r && typeof r === "object" && "isErr" in r && (r as RustResult).isErr()) {
		throw explain(new Error((r as RustResult).unwrapErr().message), where)
	}
	return tx.result
}

async function send<T>(tx: Tx<T>, where: Where) {
	check(tx, where)
	try {
		const sent = await tx.signAndSend()
		const hash = sent.sendTransactionResponse?.hash ?? ""
		return { hash, result: sent.result }
	} catch (e) {
		throw explain(e, where)
	}
}

export type PublicSignals = string[]

export async function prove(signer: Signer, proof: Groth16Proof, publicSignals: PublicSignals) {
	const tx = await clients(signer).registry.prove({
		wallet: signer.address,
		policy_id: POLICY,
		proof: toContractProof(proof),
		public_inputs: publicSignals.map(BigInt),
	})
	return send(tx, "registry")
}

/** Simulate `prove` with `wallet` as the claimed wallet (for the "try to break it" checks). */
export async function simulateProve(signer: Signer, wallet: string, proof: Groth16Proof, publicSignals: PublicSignals) {
	const tx = await clients(signer).registry.prove({
		wallet,
		policy_id: POLICY,
		proof: toContractProof(proof),
		public_inputs: publicSignals.map(BigInt),
	})
	return check(tx, "registry")
}

export async function deposit(signer: Signer, amount: bigint) {
	return send(await clients(signer).pool.deposit({ from: signer.address, amount }), "token")
}

export async function simulateTransfer(signer: Signer, to: string, amount: bigint) {
	return check(await clients(signer).token.transfer({ from: signer.address, to, amount }), "token")
}

export async function isEligible(address: string) {
	return check(await clients().registry.is_eligible({ wallet: address, policy_id: POLICY }), "registry")
}

export async function getPass(address: string) {
	return check(await clients().registry.pass({ wallet: address, policy_id: POLICY }), "registry") ?? undefined
}

export async function balances(address: string) {
	const c = clients()
	const [token, pool] = await Promise.all([c.token.balance({ account: address }), c.pool.balance_of({ user: address })])
	return { token: check(token, "token"), pool: check(pool, "token") }
}
