#![no_std]
//! Identity verifier for an OpenZeppelin RWA (SEP-57) token, backed by Munis.
//!
//! The OZ token calls `verify_identity(account)` on its identity verifier for the recipient of
//! every mint and transfer (and the sender, unless exempt), and `recovery_target(old)` during
//! recovery. The standard verifier looks the account up in a public identity registry
//! (wallet -> identity contract -> country and KYC claims). This one asks the Munis registry
//! whether the account holds a ZK-proved pass for one policy, or is a contract the policy's
//! issuer approved. Nothing about the holder is stored or revealed.
//!
//! One verifier per (token, policy). It's immutable: to change policy, deploy a new verifier and
//! point the token at it with `set_identity_verifier`.

use soroban_sdk::{
    Address, Env, U256, contract, contractclient, contracterror, contractimpl, contracttype,
    panic_with_error,
};

/// The one munis_registry function this verifier calls.
#[contractclient(name = "MunisRegistryClient")]
pub trait MunisRegistry {
    /// See `munis_registry::is_eligible`.
    fn is_eligible(env: Env, wallet: Address, policy_id: U256) -> bool;
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    /// The account has no valid Munis pass for the policy and isn't an approved contract.
    NotEligible = 1,
}

#[contracttype]
enum DataKey {
    Registry,
    PolicyId,
}

#[contract]
pub struct MunisIdentityVerifier;

#[contractimpl]
impl MunisIdentityVerifier {
    /// Bind this adapter to a Munis registry and one policy. A token's identity checks then mean
    /// "holds a valid pass for this policy".
    pub fn __constructor(env: Env, registry: Address, policy_id: U256) {
        let s = env.storage().instance();
        s.set(&DataKey::Registry, &registry);
        s.set(&DataKey::PolicyId, &policy_id);
    }

    /// Called by the OZ RWA token. Returns normally if eligible, panics with
    /// `Error::NotEligible` otherwise (which reverts the mint or transfer).
    pub fn verify_identity(env: Env, account: Address) {
        let (registry, policy_id) = Self::config(env.clone());
        env.storage()
            .instance()
            .extend_ttl(17_280 * 30, 17_280 * 60);
        if !MunisRegistryClient::new(&env, &registry).is_eligible(&account, &policy_id) {
            panic_with_error!(&env, Error::NotEligible);
        }
    }

    /// Munis has no account recovery: a new wallet proves again with a re-issued credential.
    pub fn recovery_target(_env: Env, _old_account: Address) -> Option<Address> {
        None
    }

    /// The registry and policy this adapter checks.
    pub fn config(env: Env) -> (Address, U256) {
        let s = env.storage().instance();
        (
            s.get(&DataKey::Registry).unwrap(),
            s.get(&DataKey::PolicyId).unwrap(),
        )
    }
}
