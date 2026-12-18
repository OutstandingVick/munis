// Contract calls for one signer. Clients are built at runtime from each contract's on-chain
// spec (contract.Client.from), so the app needs no code generation step.
import { contract } from "@stellar/stellar-sdk"
import { deployment } from "./config"
import { explain, type Where } from "./errors"
import { type Signer } from "./signer"
import { toContractProof, type Groth16Proof } from "./zk"

const POLICY = BigInt(deployment.policyId)
const { registry: REGISTRY, pool: POOL, token: TOKEN } = deployment.contracts

type Tx<T = unknown> = contract.AssembledTransaction<T>
type Call = (args: Record<string, unknown>) => Promise<Tx>
/** The contract methods this app calls (registry, pool and token share one shape here). */
type Methods = {
	prove: Call
	pass: Call
	deposit: Call
	balance_of: Call
	transfer: Call
	balance: Call
}

const cache = new Map<string, Promise<contract.Client>>()

/** A client for `contractId`, signing as `signer` (read-only when no signer). */
function client(contractId: string, signer?: Signer): Promise<Methods> {
	const key = `${contractId}:${signer?.address ?? ""}`
	if (!cache.has(key)) {
		cache.set(
			key,
			contract.Client.from({
				contractId,
				networkPassphrase: deployment.networkPassphrase,
				rpcUrl: deployment.rpcUrl,
				publicKey: signer?.address,
				signTransaction: signer?.signTransaction,
			}),
		)
	}
	return cache.get(key)! as unknown as Promise<Methods>
}

type RustResult = { isErr(): boolean; unwrapErr(): { message: string } }

/** Throw a named MunisError if simulation failed or returned a contract Err. */
function check<T>(tx: Tx, where: Where): T {
	const sim = tx.simulation as { error?: string } | undefined
	if (sim?.error) throw explain(new Error(sim.error), where)
	const r = tx.result as unknown
	if (r && typeof r === "object" && "isErr" in r && (r as RustResult).isErr()) {
		throw explain(new Error((r as RustResult).unwrapErr().message), where)
	}
	return tx.result as T
}

async function send(tx: Tx, where: Where) {
	check(tx, where)
	try {
		const sent = await tx.signAndSend()
		return { hash: sent.sendTransactionResponse?.hash ?? "" }
	} catch (e) {
		throw explain(e, where)
	}
}

const proveArgs = (
	wallet: string,
	proof: Groth16Proof,
	publicSignals: string[],
) => ({
	wallet,
	policy_id: POLICY,
	proof: toContractProof(proof),
	public_inputs: publicSignals.map(BigInt),
})

/** Submit an eligibility proof; the registry stores a pass for the signer. */
export async function prove(
	signer: Signer,
	proof: Groth16Proof,
	publicSignals: string[],
) {
	const registry = await client(REGISTRY, signer)
	return send(
		await registry.prove(proveArgs(signer.address, proof, publicSignals)),
		"registry",
	)
}

/** Simulate `prove` claiming `wallet` (for the "try to break it" checks). Nothing is submitted. */
export async function simulateProve(
	signer: Signer,
	wallet: string,
	proof: Groth16Proof,
	publicSignals: string[],
) {
	const registry = await client(REGISTRY, signer)
	return check(
		await registry.prove(proveArgs(wallet, proof, publicSignals)),
		"registry",
	)
}

export async function deposit(signer: Signer, amount: bigint) {
	const pool = await client(POOL, signer)
	return send(await pool.deposit({ from: signer.address, amount }), "token")
}

/** Simulate a token transfer. Nothing is submitted. */
export async function simulateTransfer(
	signer: Signer,
	to: string,
	amount: bigint,
) {
	const token = await client(TOKEN, signer)
	return check(
		await token.transfer({ from: signer.address, to, amount }),
		"token",
	)
}

export async function getPass(address: string) {
	const registry = await client(REGISTRY)
	const pass = check<
		{ expiry: bigint; issuer: string; nullifier: bigint } | undefined
	>(await registry.pass({ wallet: address, policy_id: POLICY }), "registry")
	return pass ?? undefined
}

export async function balances(address: string) {
	const [token, pool] = await Promise.all([client(TOKEN), client(POOL)])
	const [t, p] = await Promise.all([
		token.balance({ account: address }),
		pool.balance_of({ user: address }),
	])
	return { token: check<bigint>(t, "token"), pool: check<bigint>(p, "token") }
}
