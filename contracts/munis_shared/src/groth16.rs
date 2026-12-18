//! Groth16 verification on BN254, shared by `munis_verifier` and `munis_registry`.
//! Adapted from SDF's `soroban-examples/groth16_verifier` (Apache-2.0).

use soroban_sdk::{
    Env, Vec, contracttype,
    crypto::bn254::{Bn254Fr, Bn254G1Affine, Bn254G2Affine},
};

#[derive(Clone)]
#[contracttype]
pub struct VerificationKey {
    pub alpha: Bn254G1Affine,
    pub beta: Bn254G2Affine,
    pub gamma: Bn254G2Affine,
    pub delta: Bn254G2Affine,
    pub ic: Vec<Bn254G1Affine>,
}

#[derive(Clone)]
#[contracttype]
pub struct Proof {
    pub a: Bn254G1Affine,
    pub b: Bn254G2Affine,
    pub c: Bn254G1Affine,
}

/// `None` if the number of public inputs doesn't match the key; otherwise whether
/// e(-A, B) * e(alpha, beta) * e(vk_x, gamma) * e(C, delta) == 1.
pub fn verify(
    env: &Env,
    vk: &VerificationKey,
    proof: &Proof,
    public_inputs: &Vec<Bn254Fr>,
) -> Option<bool> {
    if public_inputs.len() + 1 != vk.ic.len() {
        return None;
    }
    let bn = env.crypto().bn254();
    let mut vk_x = vk.ic.get_unchecked(0);
    for (input, point) in public_inputs.iter().zip(vk.ic.iter().skip(1)) {
        vk_x = bn.g1_add(&vk_x, &bn.g1_mul(&point, &input));
    }
    let lhs = soroban_sdk::vec![
        env,
        -proof.a.clone(),
        vk.alpha.clone(),
        vk_x,
        proof.c.clone()
    ];
    let rhs = soroban_sdk::vec![
        env,
        proof.b.clone(),
        vk.beta.clone(),
        vk.gamma.clone(),
        vk.delta.clone()
    ];
    Some(bn.pairing_check(lhs, rhs))
}
