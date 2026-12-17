pragma circom 2.1.0;

include "circomlib/circuits/poseidon.circom";
include "circomlib/circuits/comparators.circom";
include "circomlib/circuits/bitify.circom";
include "lib/merkle.circom";

// Munis eligibility proof.
//
// Proves: a credential the issuer approved (a leaf under issuerRoot) satisfies a policy
// (age, jurisdiction, tier), without revealing the credential. The proof is bound to one
// wallet (walletHash) and produces one nullifier per (credential, policy).
//
// Public inputs, in this order:
//   0 policyId    = Poseidon(maxBirthYear, jurisdictionSetRoot, minTier)
//   1 walletHash  = Poseidon(addr_hi, addr_lo) of the wallet that calls `prove`
//   2 nullifier   = Poseidon(credentialSecret, policyId)
//   3 expiry      = when the pass expires; must be <= credentialExpiry
//   4 issuerRoot  = Merkle root of issuer-approved credential leaves
//
// Age: the policy fixes maxBirthYear = (policy year) - minAge, and it is part of policyId.
// So the prover cannot pick the "current year". Granularity is whole years.
//
// The contract must also check (Phase 2): walletHash == walletHash(caller) with
// caller.require_auth(), expiry > now, issuerRoot is a registered root, policyId is a
// registered policy, and the nullifier is unused.
template Eligibility(issuerDepth, jurisdictionDepth) {
    // public
    signal input policyId;
    signal input walletHash;
    signal input nullifier;
    signal input expiry;
    signal input issuerRoot;

    // private: credential
    signal input birthYear;
    signal input jurisdiction;
    signal input tier;
    signal input credentialExpiry;
    signal input credentialSecret;
    // private: policy
    signal input maxBirthYear;
    signal input jurisdictionSetRoot;
    signal input minTier;
    // private: Merkle paths
    signal input issuerPathElements[issuerDepth];
    signal input issuerPathIndices[issuerDepth];
    signal input jurisdictionPathElements[jurisdictionDepth];
    signal input jurisdictionPathIndices[jurisdictionDepth];

    // Range checks so the comparators below are sound.
    component r16[2];
    r16[0] = Num2Bits(16); r16[0].in <== birthYear;
    r16[1] = Num2Bits(16); r16[1].in <== maxBirthYear;
    component r8[2];
    r8[0] = Num2Bits(8); r8[0].in <== tier;
    r8[1] = Num2Bits(8); r8[1].in <== minTier;
    component r64[2];
    r64[0] = Num2Bits(64); r64[0].in <== expiry;
    r64[1] = Num2Bits(64); r64[1].in <== credentialExpiry;

    // Credential leaf commits to Poseidon(secret), never the secret.
    component secretHash = Poseidon(1);
    secretHash.inputs[0] <== credentialSecret;
    component leaf = Poseidon(5);
    leaf.inputs[0] <== birthYear;
    leaf.inputs[1] <== jurisdiction;
    leaf.inputs[2] <== tier;
    leaf.inputs[3] <== credentialExpiry;
    leaf.inputs[4] <== secretHash.out;

    component issuer = MerkleRoot(issuerDepth);
    issuer.leaf <== leaf.out;
    for (var i = 0; i < issuerDepth; i++) {
        issuer.pathElements[i] <== issuerPathElements[i];
        issuer.pathIndices[i] <== issuerPathIndices[i];
    }
    issuer.root === issuerRoot;

    // Age: birthYear <= maxBirthYear
    component oldEnough = LessEqThan(16);
    oldEnough.in[0] <== birthYear;
    oldEnough.in[1] <== maxBirthYear;
    oldEnough.out === 1;

    // Tier: tier >= minTier
    component tierOk = GreaterEqThan(8);
    tierOk.in[0] <== tier;
    tierOk.in[1] <== minTier;
    tierOk.out === 1;

    // Jurisdiction is in the policy's allowed set (leaf = Poseidon(jurisdiction)).
    component jLeaf = Poseidon(1);
    jLeaf.inputs[0] <== jurisdiction;
    component jSet = MerkleRoot(jurisdictionDepth);
    jSet.leaf <== jLeaf.out;
    for (var i = 0; i < jurisdictionDepth; i++) {
        jSet.pathElements[i] <== jurisdictionPathElements[i];
        jSet.pathIndices[i] <== jurisdictionPathIndices[i];
    }
    jSet.root === jurisdictionSetRoot;

    // Pass expiry cannot outlive the credential.
    component notAfter = LessEqThan(64);
    notAfter.in[0] <== expiry;
    notAfter.in[1] <== credentialExpiry;
    notAfter.out === 1;

    // Policy and nullifier.
    component policy = Poseidon(3);
    policy.inputs[0] <== maxBirthYear;
    policy.inputs[1] <== jurisdictionSetRoot;
    policy.inputs[2] <== minTier;
    policy.out === policyId;

    component nf = Poseidon(2);
    nf.inputs[0] <== credentialSecret;
    nf.inputs[1] <== policyId;
    nf.out === nullifier;

    // walletHash is only bound as a public input; the contract checks it against the caller.
    // The square keeps it in a constraint so no optimiser can drop it.
    signal walletHashSquared;
    walletHashSquared <== walletHash * walletHash;
}

component main {public [policyId, walletHash, nullifier, expiry, issuerRoot]} = Eligibility(16, 8);
