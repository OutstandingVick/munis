// MOCK KYC issuer: records whatever facts it's given (no identity checks), approves them as a
// Merkle leaf, and publishes the new root on-chain. The holder's secret never reaches it: the
// browser sends only Poseidon(secret).
import { buildTree } from "../../scripts/lib/merkle.mjs"
import { poseidon } from "../../scripts/lib/hash.mjs"
import { ISSUER_DEPTH, JURISDICTION_DEPTH, jurisdictionTree, policyId as computePolicyId } from "../../scripts/lib/credential.mjs"
import { readFileSync } from "node:fs"
import type { Config } from "./config.js"
import { addr, Chain, ContractCallError, i128, u256 } from "./chain.js"
import type { Store } from "./store.js"

export const FR = 21888242871839275222246405745257275088548364400416034343698204186575808495617n
const YEAR = 365 * 86400

export type Policy = {
	name: string
	maxBirthYear: number
	jurisdictions: number[]
	minTier: number
}

export class HttpError extends Error {
	constructor(
		readonly status: number,
		readonly code: string,
		message: string,
	) {
		super(message)
	}
}

export type CredentialRequest = { birthYear: number; jurisdiction: number; tier: number; secretHash: string }

export class Issuer {
	readonly policy: Policy
	private lock: Promise<unknown> = Promise.resolve()

	constructor(
		readonly cfg: Config,
		readonly store: Store,
		readonly chain: Chain,
		policyFile = new URL("../../circuits/examples/policy.json", import.meta.url),
	) {
		this.policy = JSON.parse(readFileSync(policyFile, "utf8")) as Policy
	}

	async policyInfo() {
		const jTree = await jurisdictionTree(this.policy.jurisdictions)
		const id = String(await computePolicyId(this.policy))
		if (id !== this.cfg.deployment.policyId) throw new Error("policy file does not match the deployment")
		return {
			...this.policy,
			policyId: id,
			jurisdictionSetRoot: String(jTree.root),
			jurisdictionDepth: JURISDICTION_DEPTH,
			jurisdictionPaths: Object.fromEntries(this.policy.jurisdictions.map((j, i) => [j, jTree.path(i)])),
			issuer: this.cfg.deployment.issuer,
			contracts: this.cfg.deployment.contracts,
		}
	}

	static validate(body: unknown): CredentialRequest {
		const b = (body ?? {}) as Record<string, unknown>
		const int = (k: string, min: number, max: number) => {
			const v = Number(b[k])
			if (!Number.isInteger(v) || v < min || v > max) throw new HttpError(400, "BadRequest", `${k} must be an integer in [${min}, ${max}]`)
			return v
		}
		const secretHash = String(b.secretHash ?? "")
		if (!/^\d{1,78}$/.test(secretHash) || BigInt(secretHash) === 0n || BigInt(secretHash) >= FR) {
			throw new HttpError(400, "BadRequest", "secretHash must be a field element (decimal string)")
		}
		return {
			birthYear: int("birthYear", 1900, new Date().getUTCFullYear()),
			jurisdiction: int("jurisdiction", 1, 999),
			tier: int("tier", 0, 255),
			secretHash,
		}
	}

	/** Approve a credential: add its leaf, publish the new root, return the holder's Merkle path. */
	issue(req: CredentialRequest) {
		const run = async () => {
			const credentialExpiry = Math.floor(Date.now() / 1000) + YEAR
			const leaf = await poseidon([req.birthYear, req.jurisdiction, req.tier, credentialExpiry, req.secretHash])
			const existing = await this.store.leaves()
			if (existing.length >= 2 ** ISSUER_DEPTH) throw new HttpError(503, "TreeFull", "issuer tree is full")
			const leaves = [...existing.map((l) => BigInt(l.leaf)), leaf]
			const tree = await buildTree(leaves, ISSUER_DEPTH)
			const index = leaves.length - 1
			// Publish first, then persist: a failed publish leaves no orphan leaf.
			const { hash } = await this.chain.send(
				this.cfg.deployment.contracts.registry,
				"publish_root",
				addr(this.cfg.deployment.issuer),
				u256(tree.root),
			)
			await this.store.appendLeaf({ leaf: String(leaf), issuedAt: Date.now() })
			return {
				credential: { birthYear: req.birthYear, jurisdiction: req.jurisdiction, tier: req.tier, credentialExpiry },
				leafIndex: index,
				leaf: String(leaf),
				issuerRoot: String(tree.root),
				...tree.path(index),
				publishTx: hash,
			}
		}
		const p = this.lock.then(run, run)
		this.lock = p.catch(() => undefined)
		return p
	}

	async issuedInLastHour() {
		const since = Date.now() - 3600_000
		return (await this.store.leaves()).filter((l) => l.issuedAt >= since).length
	}

	/** Mint demo MTB to a wallet that already holds a valid pass. Once per wallet. */
	async faucet(wallet: string) {
		const { registry, token } = this.cfg.deployment.contracts
		const eligible = await this.chain.view<boolean>(registry, "is_eligible", addr(wallet), u256(this.cfg.deployment.policyId))
		if (!eligible) throw new HttpError(403, "NotEligible", "this wallet has no valid Munis pass yet: prove first")
		if (!(await this.store.claimFaucet(wallet))) throw new HttpError(409, "AlreadyClaimed", "this wallet already received demo T-bills")
		try {
			const amount = this.cfg.limits.faucetAmount
			const { hash } = await this.chain.send(token, "mint", addr(wallet), i128(amount), addr(this.cfg.deployment.issuer))
			return { amount: String(amount), tx: hash }
		} catch (e) {
			await this.store.unclaimFaucet(wallet)
			if (e instanceof ContractCallError) throw new HttpError(502, "MintFailed", e.message)
			throw e
		}
	}
}
