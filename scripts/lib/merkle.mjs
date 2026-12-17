// Fixed-depth binary Poseidon Merkle tree. Must match circuits/lib/merkle.circom.
// Empty leaves are 0.
import { poseidon } from "./hash.mjs";

export async function buildTree(leaves, depth) {
  if (leaves.length > 2 ** depth) throw new Error(`${leaves.length} leaves exceed depth ${depth}`);
  // Precompute the root of an all-empty subtree at each level.
  const zero = [0n];
  for (let i = 0; i < depth; i++) zero.push(await poseidon([zero[i], zero[i]]));

  const levels = [leaves.map(BigInt)];
  for (let i = 0; i < depth; i++) {
    const cur = levels[i];
    const next = [];
    for (let j = 0; j < Math.ceil(cur.length / 2); j++) {
      const l = cur[2 * j];
      const r = 2 * j + 1 < cur.length ? cur[2 * j + 1] : zero[i];
      next.push(await poseidon([l, r]));
    }
    levels.push(next.length ? next : [zero[i + 1]]);
  }
  const root = levels[depth][0];

  function path(index) {
    if (index < 0 || index >= leaves.length) throw new Error(`no leaf at ${index}`);
    const pathElements = [];
    const pathIndices = [];
    let idx = index;
    for (let i = 0; i < depth; i++) {
      const sib = idx ^ 1;
      pathElements.push(String(sib < levels[i].length ? levels[i][sib] : zero[i]));
      pathIndices.push(idx & 1);
      idx >>= 1;
    }
    return { pathElements, pathIndices };
  }
  return { root, path };
}
