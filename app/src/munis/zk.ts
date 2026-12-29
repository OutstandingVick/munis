// Holder-side ZK: the credential secret, the circuit input and the proof. The secret never
// leaves the browser; the issuer only ever sees Poseidon(secret).
import { Buffer } from "buffer"
import { type Policy } from "../../../scripts/lib/credential.mjs"
import { proof as encodeProof } from "../../../scripts/lib/encode.mjs"
import { poseidon } from "../../../scripts/lib/hash.mjs"
import { buildInput } from "../../../scripts/lib/input.mjs"
import { prove as proveInBrowser, type Progress } from "../zk/prover"

export type Groth16Proof = { pi_a: string[]; pi_b: string[][]; pi_c: string[] }

/** 31 random bytes: always below the BN254 scalar field modulus. */
export function newSecret(): bigint {
	const b = crypto.getRandomValues(new Uint8Array(31))
	return BigInt(
		"0x" + Array.from(b, (x) => x.toString(16).padStart(2, "0")).join(""),
	)
}

export const commitment = (secret: bigint) => poseidon([secret])

export type IssuedCredential = {
	credential: {
		birthYear: number
		jurisdiction: number
		tier: number
		credentialExpiry: number
	}
	leafIndex: number
	leaf: string
	issuerRoot: string
	pathElements: string[]
	pathIndices: number[]
	publishTx: string
}

export async function makeProof(args: {
	secret: bigint
	issued: IssuedCredential
	policy: Policy
	wallet: string
	expiry: number
	onProgress?: (p: Progress) => void
}) {
	const input = await buildInput({
		credential: { ...args.issued.credential, credentialSecret: args.secret },
		issuerPath: args.issued,
		issuerRoot: args.issued.issuerRoot,
		policy: args.policy,
		wallet: args.wallet,
		expiry: args.expiry,
	})
	return proveInBrowser(input, args.onProgress)
}

export function toContractProof(p: Groth16Proof) {
	const e = encodeProof(p)
	return {
		a: Buffer.from(e.a, "hex"),
		b: Buffer.from(e.b, "hex"),
		c: Buffer.from(e.c, "hex"),
	}
}
