// MOCK KYC issuer API (issuer/). No real identity checks.
import { ISSUER_URL } from "./config"
import { MunisError } from "./errors"
import { type IssuedCredential } from "./zk"

export type PolicyInfo = {
	name: string
	policyId: string
	maxBirthYear: number
	minTier: number
	jurisdictions: number[]
}

async function call<T>(path: string, body?: unknown): Promise<T> {
	let r: Response
	try {
		r = await fetch(`${ISSUER_URL}${path}`, {
			method: body ? "POST" : "GET",
			headers: body ? { "content-type": "application/json" } : undefined,
			body: body ? JSON.stringify(body) : undefined,
		})
	} catch {
		throw new MunisError(
			"IssuerOffline",
			`The mock issuer at ${ISSUER_URL} isn't reachable.`,
		)
	}
	const json = (await r.json().catch(() => ({}))) as {
		error?: string
		message?: string
	}
	if (!r.ok)
		throw new MunisError(
			json.error ?? "IssuerError",
			json.message ?? `issuer error ${r.status}`,
		)
	return json as T
}

export const getPolicy = () => call<PolicyInfo>("/policy")

export const requestCredential = (
	facts: { birthYear: number; jurisdiction: number; tier: number },
	secretHash: bigint,
) =>
	call<IssuedCredential>("/credential", {
		...facts,
		secretHash: String(secretHash),
	})

/** A current root and path for a leaf the issuer already approved (needed to renew). */
export const refreshPath = (leaf: string) =>
	call<Pick<IssuedCredential, "issuerRoot" | "pathElements" | "pathIndices">>(
		`/path?leaf=${leaf}`,
	)

export const requestTbills = (wallet: string) =>
	call<{ amount: string; tx: string }>("/faucet", { wallet })
