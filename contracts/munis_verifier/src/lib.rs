#![no_std]
//! Groth16 verifier on BN254 for Munis.
//!
//! Adapted from SDF's `soroban-examples/groth16_verifier` (Apache-2.0). Difference:
//! the verifying key is fixed at deploy time (constructor) and stored, instead of being
//! passed in by the caller. A caller-supplied key would let anyone "verify" a proof
//! against a key they generated themselves.

pub use munis_shared::groth16::{Proof, VerificationKey};
use soroban_sdk::{
    Env, Vec, contract, contracterror, contractimpl, contracttype, crypto::bn254::Bn254Fr,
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

#[contracttype]
enum DataKey {
    VerifyingKey,
}

#[contract]
pub struct MunisVerifier;

#[contractimpl]
impl MunisVerifier {
    /// Store the verifying key. It is fixed for the contract's lifetime.
    pub fn __constructor(env: Env, verification_key: VerificationKey) -> Result<(), Groth16Error> {
        if verification_key.ic.is_empty() {
            return Err(Groth16Error::MalformedVerifyingKey);
        }
        env.storage()
            .instance()
            .set(&DataKey::VerifyingKey, &verification_key);
        Ok(())
    }

    /// The stored verifying key.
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
        munis_shared::groth16::verify(&env, &Self::vk(&env), &proof, &public_inputs)
            .ok_or(Groth16Error::WrongPublicInputCount)
    }

    /// Load the stored verifying key.
    fn vk(env: &Env) -> VerificationKey {
        env.storage()
            .instance()
            .get(&DataKey::VerifyingKey)
            .expect("constructor sets the verifying key")
    }
}
