export type MerklePath = { pathElements: string[]; pathIndices: number[] }
export function buildTree(
	leaves: (bigint | string)[],
	depth: number,
): Promise<{ root: bigint; path(index: number): MerklePath }>
