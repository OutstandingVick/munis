pragma circom 2.1.0;

include "circomlib/circuits/poseidon.circom";

// Binary Merkle inclusion with Poseidon(left, right) nodes.
// pathIndices[i] = 0 if the current node is the left child at level i, 1 if right.
// Must match scripts/lib/merkle.mjs.
template MerkleRoot(depth) {
    signal input leaf;
    signal input pathElements[depth];
    signal input pathIndices[depth];
    signal output root;

    signal cur[depth + 1];
    signal left[depth];
    signal right[depth];
    component h[depth];
    cur[0] <== leaf;
    for (var i = 0; i < depth; i++) {
        pathIndices[i] * (pathIndices[i] - 1) === 0;
        // left = idx ? sibling : cur ; right = idx ? cur : sibling
        left[i] <== cur[i] + pathIndices[i] * (pathElements[i] - cur[i]);
        right[i] <== pathElements[i] + pathIndices[i] * (cur[i] - pathElements[i]);
        h[i] = Poseidon(2);
        h[i].inputs[0] <== left[i];
        h[i].inputs[1] <== right[i];
        cur[i + 1] <== h[i].out;
    }
    root <== cur[depth];
}
