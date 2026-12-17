pragma circom 2.1.0;

// Phase 1 cost probe: 5 public inputs, the same count as the eligibility circuit.
// Verify cost depends on the number of public inputs, not on circuit size.
template Cost5() {
    signal input x[5];
    signal input secret;
    signal sq;
    sq <== secret * secret;
}

component main {public [x]} = Cost5();
