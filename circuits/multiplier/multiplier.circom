pragma circom 2.1.0;

// Phase 0 test circuit: prove knowledge of a and b with a * b = c, where c is public.
// Used only to prove the circom -> snarkjs -> Soroban pipeline end to end.
template Multiplier() {
    signal input a;
    signal input b;
    signal output c;

    // Reject the trivial factorisations 1 * c and c * 1.
    signal aMinusOneInv;
    signal bMinusOneInv;
    aMinusOneInv <-- 1 / (a - 1);
    bMinusOneInv <-- 1 / (b - 1);
    aMinusOneInv * (a - 1) === 1;
    bMinusOneInv * (b - 1) === 1;

    c <== a * b;
}

component main = Multiplier();
