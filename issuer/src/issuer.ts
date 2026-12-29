// MOCK KYC issuer: records whatever facts it's given (no identity checks), approves them as a
// Merkle leaf, and publishes the new root on-chain. The holder's secret never reaches it: the
// browser sends only Poseidon(secret).
import policyFile from "../../circuits/examples/policy.json" with { type: "json" }
import {
	ISSUER_DEPTH,
	JURISDICTION_DEPTH,
	jurisdictionTree,
	policyId as computePolicyId,
} from "../../scripts/lib/credential.mjs"
import { poseidon } from "../../scripts/lib/hash.mjs"
import { buildTree } from "../../scripts/lib/merkle.mjs"
import { addr, type Chain, ContractCallError, i128, u256 } from "./chain.js"
import { type Config } from "./config.js"
import { type Store } from "./store.js"

export const FR =
	21888242871839275222246405745257275088548364400416034343698204186575808495617n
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

export type CredentialRequest = {
	birthYear: number
	jurisdiction: number
	tier: number
	secretHash: string
}

export class Issuer {
	readonly policy: Policy = policyFile

	constructor(
		readonly cfg: Config,
		readonly store: Store,
		readonly chain: Chain,
	) {}

	async policyInfo() {
		const jTree = await jurisdictionTree(this.policy.jurisdictions)
		const id = String(await computePolicyId(this.policy))
		if (id !== this.cfg.deployment.policyId)
			throw new Error("policy file does not match the deployment")
		return {
			...this.policy,
			policyId: id,
			jurisdictionSetRoot: String(jTree.root),
			jurisdictionDepth: JURISDICTION_DEPTH,
			jurisdictionPaths: Object.fromEntries(
				this.policy.jurisdictions.map((j, i) => [j, jTree.path(i)]),
			),
			issuer: this.cfg.deployment.issuer,
			contracts: this.cfg.deployment.contracts,
		}
	}

	static validate(body: unknown): CredentialRequest {
		const b = (body ?? {}) as Record<string, unknown>
		const int = (k: string, min: number, max: number) => {
			const v = Number(b[k])
			if (!Number.isInteger(v) || v < min || v > max)
				throw new HttpError(
					400,
					"BadRequest",
					`${k} must be an integer in [${min}, ${max}]`,
				)
			return v
		}
		const secretHash = String(b.secretHash ?? "")
		if (
			!/^\d{1,78}$/.test(secretHash) ||
			BigInt(secretHash) === 0n ||
			BigInt(secretHash) >= FR
		) {
			throw new HttpError(
				400,
				"BadRequest",
				"secretHash must be a field element (decimal string)",
			)
		}
		return {
			birthYear: int("birthYear", 1900, new Date().getUTCFullYear()),
			jurisdiction: int("jurisdiction", 1, 999),
			tier: int("tier", 0, 255),
			secretHash,
		}
	}

	/**
	 * Approve a credential: add its leaf, publish the new root, return the holder's Merkle path.
	 * Runs under the issuer lock, so two requests can't both build on the same tree.
	 */
	issue(req: CredentialRequest) {
		return this.store.withLock(async () => {
			const credentialExpiry = Math.floor(Date.now() / 1000) + YEAR
			const leaf = await poseidon([
				req.birthYear,
				req.jurisdiction,
				req.tier,
				credentialExpiry,
				req.secretHash,
			])
			const existing = await this.store.leaves()
			if (existing.length >= 2 ** ISSUER_DEPTH)
				throw new HttpError(503, "TreeFull", "issuer tree is full")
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
				credential: {
					birthYear: req.birthYear,
					jurisdiction: req.jurisdiction,
					tier: req.tier,
					credentialExpiry,
				},
				leafIndex: index,
				leaf: String(leaf),
				issuerRoot: String(tree.root),
				...tree.path(index),
				publishTx: hash,
			}
		})
	}

	/**
	 * The current root and Merkle path for a leaf already in the tree, so a holder can prove
	 * again (renew) after newer credentials have replaced the root they were issued under.
	 */
	async path(leaf: string) {
		const leaves = (await this.store.leaves()).map((l) => BigInt(l.leaf))
		const index = /^\d{1,78}$/.test(leaf) ? leaves.indexOf(BigInt(leaf)) : -1
		if (index < 0)
			throw new HttpError(404, "LeafNotFound", "no credential with this leaf")
		const tree = await buildTree(leaves, ISSUER_DEPTH)
		return { issuerRoot: String(tree.root), ...tree.path(index) }
	}

	/** Mint demo MTB to a wallet that already holds a valid pass. Once per wallet. */
	async faucet(wallet: string) {
		const { registry, token } = this.cfg.deployment.contracts
		const eligible = await this.chain.view<boolean>(
			registry,
			"is_eligible",
			addr(wallet),
			u256(this.cfg.deployment.policyId),
		)
		if (!eligible)
			throw new HttpError(
				403,
				"NotEligible",
				"this wallet has no valid Munis pass yet: prove first",
			)
		if (!(await this.store.claimFaucet(wallet)))
			throw new HttpError(
				409,
				"AlreadyClaimed",
				"this wallet already received demo T-bills",
			)
		try {
			const amount = this.cfg.limits.faucetAmount
			const { hash } = await this.store.withLock(() =>
				this.chain.send(
					token,
					"mint",
					addr(wallet),
					i128(amount),
					addr(this.cfg.deployment.issuer),
				),
			)
			return { amount: String(amount), tx: hash }
		} catch (e) {
			await this.store.unclaimFaucet(wallet)
			if (e instanceof ContractCallError)
				throw new HttpError(502, "MintFailed", e.message)
			throw e
		}
	}
}
