// Contract error codes -> names and plain-language messages.

type Named = { name: string; message: string }

const REGISTRY: Record<number, Named> = {
	1: {
		name: "WalletMismatch",
		message: "This proof was made for a different wallet.",
	},
	2: {
		name: "PolicyNotFound",
		message: "The policy in this proof isn't registered.",
	},
	3: {
		name: "PolicyInactive",
		message: "This policy is paused by its issuer.",
	},
	4: {
		name: "UnknownRoot",
		message:
			"The issuer's tree has moved on: get a fresh credential path and prove again.",
	},
	5: { name: "Expired", message: "The requested pass expiry is in the past." },
	6: {
		name: "NullifierUsed",
		message:
			"This credential already made a pass, and this proof doesn't extend it.",
	},
	7: {
		name: "InvalidProof",
		message: "The zero-knowledge proof didn't verify.",
	},
	8: {
		name: "WrongPublicInputCount",
		message: "The proof has the wrong number of public inputs.",
	},
	9: {
		name: "NonCanonicalInput",
		message: "A public input isn't a valid field element.",
	},
	10: { name: "IssuerNotRegistered", message: "The issuer isn't registered." },
	14: { name: "PassNotFound", message: "No pass found." },
}
// The token rejects a transfer through munis_identity_verifier's error #1.
const TOKEN: Record<number, Named> = {
	1: {
		name: "NotEligible",
		message: "The token refused: this wallet has no valid Munis pass.",
	},
}

export type Where = "registry" | "token"

export class MunisError extends Error {
	constructor(
		readonly name: string,
		message: string,
		readonly code?: number,
	) {
		super(message)
	}
}

export function explain(e: unknown, where: Where): MunisError {
	if (e instanceof MunisError) return e
	const text = e instanceof Error ? e.message : String(e)
	const code = Number(text.match(/Error\(Contract, #(\d+)\)/)?.[1] ?? NaN)
	const table = where === "registry" ? REGISTRY : TOKEN
	if (table[code])
		return new MunisError(table[code].name, table[code].message, code)
	if (/Error\(Auth/.test(text))
		return new MunisError(
			"AuthFailed",
			"The wallet didn't authorize this call.",
		)
	if (/reject|denied|declin/i.test(text))
		return new MunisError(
			"Rejected",
			"You rejected the request in your wallet.",
		)
	return new MunisError("Error", (text.split("\n")[0] ?? text).slice(0, 200))
}
