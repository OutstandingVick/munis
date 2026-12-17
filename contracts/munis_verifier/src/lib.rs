#![no_std]
//! Groth16 verifier on BN254 for Munis.
//!
//! Adapted from SDF's `soroban-examples/groth16_verifier` (Apache-2.0). Difference:
//! the verifying key is fixed at deploy time (constructor) and stored, instead of being
//! passed in by the caller. A caller-supplied key would let anyone "verify" a proof
//! against a key they generated themselves.

use soroban_sdk::{
    Env, Vec, contract, contracterror, contractimpl, contracttype,
    crypto::bn254::{Bn254Fr, Bn254G1Affine, Bn254G2Affine},
};

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Groth16Error {
    /// Number of public inputs does not match the verifying key.
    WrongPublicInputCount = 1,
    /// The verifying key has no IC points.
    MalformedVerifyingKey = 2,
}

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

#[contracttype]
enum DataKey {
    VerifyingKey,
}

#[contract]
pub struct MunisVerifier;

#[contractimpl]
impl MunisVerifier {
    pub fn __constructor(env: Env, verification_key: VerificationKey) -> Result<(), Groth16Error> {
        if verification_key.ic.is_empty() {
            return Err(Groth16Error::MalformedVerifyingKey);
        }
        env.storage()
            .instance()
            .set(&DataKey::VerifyingKey, &verification_key);
        Ok(())
    }

    pub fn verification_key(env: Env) -> VerificationKey {
        Self::vk(&env)
    }

    /// Returns true if `proof` is a valid Groth16 proof for `public_inputs`
    /// under the stored verifying key, false otherwise.
    pub fn verify_proof(
        env: Env,
        proof: Proof,
        public_inputs: Vec<Bn254Fr>,
    ) -> Result<bool, Groth16Error> {
        let vk = Self::vk(&env);
        if public_inputs.len() + 1 != vk.ic.len() {
            return Err(Groth16Error::WrongPublicInputCount);
        }

        let bn = env.crypto().bn254();
        let mut vk_x = vk.ic.get_unchecked(0);
        for (input, point) in public_inputs.iter().zip(vk.ic.iter().skip(1)) {
            vk_x = bn.g1_add(&vk_x, &bn.g1_mul(&point, &input));
        }

        // e(-A, B) * e(alpha, beta) * e(vk_x, gamma) * e(C, delta) == 1
        let lhs = soroban_sdk::vec![&env, -proof.a, vk.alpha, vk_x, proof.c];
        let rhs = soroban_sdk::vec![&env, proof.b, vk.beta, vk.gamma, vk.delta];
        Ok(bn.pairing_check(lhs, rhs))
    }

    fn vk(env: &Env) -> VerificationKey {
        env.storage()
            .instance()
            .get(&DataKey::VerifyingKey)
            .expect("constructor sets the verifying key")
    }
}
