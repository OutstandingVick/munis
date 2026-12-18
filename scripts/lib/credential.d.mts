import type { MerklePath } from "./merkle.mjs"
export const ISSUER_DEPTH: number
export const JURISDICTION_DEPTH: number
export type Policy = { maxBirthYear: number; jurisdictions: number[]; minTier: number }
export type Credential = {
	birthYear: number
	jurisdiction: number
	tier: number
	credentialExpiry: number
	credentialSecret?: bigint | string
	secretHash?: bigint | string
}
export function credentialLeaf(c: Credential): Promise<bigint>
export function jurisdictionTree(jurisdictions: number[]): Promise<{ root: bigint; path(i: number): MerklePath }>
export function policyId(policy: Policy): Promise<bigint>
export function nullifier(credentialSecret: bigint | string, policyId: bigint | string): Promise<bigint>
