import type { Credential, Policy } from "./credential.mjs"
export type CircuitInput = Record<string, string | string[]>
export function buildInput(args: {
	credential: Credential & { credentialSecret: bigint | string }
	issuerPath: { pathElements: (string | bigint)[]; pathIndices: (number | string)[] }
	issuerRoot: string | bigint
	policy: Policy
	wallet: string
	expiry: number | string | bigint
}): Promise<CircuitInput>
