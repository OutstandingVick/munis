#![no_std]
//! Munis registry: trusted issuers publish Merkle roots of approved credentials and register
//! policies; wallets submit Groth16 proofs to get a pass for a policy, without revealing who
//! they are. Tokens ask `is_eligible(wallet, policy_id)` (through `munis_identity_verifier`).
//!
//! The Groth16 check runs in this contract (via `munis_shared::groth16`) against a verifying key
//! fixed at deploy. Public inputs, in order: `[policyId, walletHash, nullifier, expiry, issuerRoot]`.

use munis_shared::groth16::{self, Proof, VerificationKey};
use soroban_sdk::{
    Address, Env, String, U256, Vec, contract, contracterror, contractevent, contractimpl,
    contracttype, crypto::bn254::Bn254Fr,
};

/// How many recent roots per issuer a proof may use.
pub const ROOT_HISTORY: u32 = 10;
/// Number of public inputs of the eligibility circuit.
pub const PUBLIC_INPUTS: u32 = 5;
const LEDGER_SECONDS: u64 = 5;
const DAY_LEDGERS: u32 = 17_280;
/// Extra lifetime for a nullifier beyond its pass.
const NULLIFIER_MARGIN_LEDGERS: u32 = 30 * DAY_LEDGERS;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    /// walletHash in the proof isn't the caller's wallet.
    WalletMismatch = 1,
    /// policyId isn't registered.
    PolicyNotFound = 2,
    /// The policy exists but is inactive.
    PolicyInactive = 3,
    /// issuerRoot isn't one of the policy issuer's recent roots.
    UnknownRoot = 4,
    /// expiry is not in the future.
    Expired = 5,
    /// The nullifier was already used, and this isn't the same wallet extending its live pass.
    NullifierUsed = 6,
    /// The Groth16 proof doesn't verify.
    InvalidProof = 7,
    /// Wrong number of public inputs.
    WrongPublicInputCount = 8,
    /// A public input is not a canonical field element (>= r).
    NonCanonicalInput = 9,
    /// The issuer isn't registered with this registry.
    IssuerNotRegistered = 10,
    /// The issuer is already registered.
    IssuerAlreadyRegistered = 11,
    /// A policy with this id is already registered.
    PolicyAlreadyRegistered = 12,
    /// The caller isn't the policy's issuer.
    NotPolicyIssuer = 13,
    /// The wallet has no pass for this policy.
    PassNotFound = 14,
    /// expiry doesn't fit in a u64 timestamp.
    BadExpiry = 15,
}

#[derive(Clone, Debug, Eq, PartialEq)]
#[contracttype]
pub struct RootEntry {
    pub root: U256,
    pub ledger: u32,
}

#[derive(Clone, Debug, Eq, PartialEq)]
#[contracttype]
pub struct PolicyInfo {
    pub issuer: Address,
    pub label: String,
    pub active: bool,
}

#[derive(Clone, Debug, Eq, PartialEq)]
#[contracttype]
pub struct Pass {
    pub expiry: u64,
    pub nullifier: U256,
    pub issuer: Address,
}

#[contracttype]
enum DataKey {
    Admin,
    VerifyingKey,
    /// Issuer -> Vec<RootEntry>, newest last, at most ROOT_HISTORY. Present = registered.
    Roots(Address),
    Policy(U256),
    Nullifier(U256),
    Pass(Address, U256),
    Approved(Address, Address),
}

#[contractevent]
pub struct PassIssued {
    #[topic]
    pub policy_id: U256,
    pub nullifier: U256,
    pub expiry: u64,
}

#[contractevent]
pub struct PassRevoked {
    #[topic]
    pub policy_id: U256,
    pub nullifier: U256,
}

#[contractevent]
pub struct RootPublished {
    #[topic]
    pub issuer: Address,
    pub root: U256,
}

#[contract]
pub struct MunisRegistry;

#[contractimpl]
impl MunisRegistry {
    /// Set the admin and the eligibility circuit's Groth16 verification key (5 public inputs).
    /// The key can't be changed later: a new circuit means a new registry.
    pub fn __constructor(env: Env, admin: Address, verification_key: VerificationKey) {
        assert_eq!(
            verification_key.ic.len(),
            PUBLIC_INPUTS + 1,
            "verifying key must have 6 IC points"
        );
        let s = env.storage().instance();
        s.set(&DataKey::Admin, &admin);
        s.set(&DataKey::VerifyingKey, &verification_key);
    }

    // ---- admin ----------------------------------------------------------------------------

    /// The admin, who registers and removes issuers.
    pub fn admin(env: Env) -> Address {
        env.storage().instance().get(&DataKey::Admin).unwrap()
    }

    /// Admin: trust `issuer` to publish credential roots and register policies.
    pub fn register_issuer(env: Env, issuer: Address) -> Result<(), Error> {
        Self::admin(env.clone()).require_auth();
        let key = DataKey::Roots(issuer);
        if env.storage().persistent().has(&key) {
            return Err(Error::IssuerAlreadyRegistered);
        }
        env.storage()
            .persistent()
            .set(&key, &Vec::<RootEntry>::new(&env));
        bump(&env, &key, 365 * DAY_LEDGERS);
        Ok(())
    }

    /// Removes the issuer: its roots stop being accepted, so no new passes for its policies.
    /// Existing passes stay valid until they expire or the issuer revokes them.
    pub fn remove_issuer(env: Env, issuer: Address) -> Result<(), Error> {
        Self::admin(env.clone()).require_auth();
        let key = DataKey::Roots(issuer);
        if !env.storage().persistent().has(&key) {
            return Err(Error::IssuerNotRegistered);
        }
        env.storage().persistent().remove(&key);
        Ok(())
    }

    // ---- issuer ---------------------------------------------------------------------------

    /// Issuer: publish the Merkle root of its approved credentials. The last 10 roots stay
    /// valid, so proofs made against a slightly older root still verify.
    pub fn publish_root(env: Env, issuer: Address, root: U256) -> Result<(), Error> {
        issuer.require_auth();
        let key = DataKey::Roots(issuer.clone());
        let mut roots: Vec<RootEntry> = env
            .storage()
            .persistent()
            .get(&key)
            .ok_or(Error::IssuerNotRegistered)?;
        roots.push_back(RootEntry {
            root: root.clone(),
            ledger: env.ledger().sequence(),
        });
        while roots.len() > ROOT_HISTORY {
            roots.pop_front();
        }
        env.storage().persistent().set(&key, &roots);
        bump(&env, &key, 365 * DAY_LEDGERS);
        RootPublished { issuer, root }.publish(&env);
        Ok(())
    }

    /// The issuer's recent roots, oldest first.
    pub fn roots(env: Env, issuer: Address) -> Result<Vec<RootEntry>, Error> {
        env.storage()
            .persistent()
            .get(&DataKey::Roots(issuer))
            .ok_or(Error::IssuerNotRegistered)
    }

    /// Issuer: register a policy. `policy_id` = Poseidon(maxBirthYear, jurisdictionSetRoot, minTier),
    /// so the id itself commits to the rules a proof is checked against.
    pub fn register_policy(
        env: Env,
        issuer: Address,
        policy_id: U256,
        label: String,
    ) -> Result<(), Error> {
        issuer.require_auth();
        if !env
            .storage()
            .persistent()
            .has(&DataKey::Roots(issuer.clone()))
        {
            return Err(Error::IssuerNotRegistered);
        }
        let key = DataKey::Policy(policy_id);
        if env.storage().persistent().has(&key) {
            return Err(Error::PolicyAlreadyRegistered);
        }
        env.storage().persistent().set(
            &key,
            &PolicyInfo {
                issuer,
                label,
                active: true,
            },
        );
        bump(&env, &key, 365 * DAY_LEDGERS);
        Ok(())
    }

    /// Policy issuer: pause or resume a policy. While paused, no new passes and no eligibility.
    pub fn set_policy_active(
        env: Env,
        issuer: Address,
        policy_id: U256,
        active: bool,
    ) -> Result<(), Error> {
        issuer.require_auth();
        let key = DataKey::Policy(policy_id);
        let mut p: PolicyInfo = env
            .storage()
            .persistent()
            .get(&key)
            .ok_or(Error::PolicyNotFound)?;
        if p.issuer != issuer {
            return Err(Error::NotPolicyIssuer);
        }
        p.active = active;
        env.storage().persistent().set(&key, &p);
        Ok(())
    }

    /// A policy's issuer, label and active flag.
    pub fn policy(env: Env, policy_id: U256) -> Result<PolicyInfo, Error> {
        env.storage()
            .persistent()
            .get(&DataKey::Policy(policy_id))
            .ok_or(Error::PolicyNotFound)
    }

    /// Let a contract (e.g. a pool) hold tokens gated by this issuer's policies.
    pub fn approve_contract(env: Env, issuer: Address, contract: Address) -> Result<(), Error> {
        issuer.require_auth();
        if !env
            .storage()
            .persistent()
            .has(&DataKey::Roots(issuer.clone()))
        {
            return Err(Error::IssuerNotRegistered);
        }
        let key = DataKey::Approved(issuer, contract);
        env.storage().persistent().set(&key, &true);
        bump(&env, &key, 365 * DAY_LEDGERS);
        Ok(())
    }

    /// Issuer: withdraw a contract approval.
    pub fn unapprove_contract(env: Env, issuer: Address, contract: Address) {
        issuer.require_auth();
        env.storage()
            .persistent()
            .remove(&DataKey::Approved(issuer, contract));
    }

    /// Removes a pass. Its nullifier stays used, so the same credential can't re-prove
    /// for this policy.
    pub fn revoke(
        env: Env,
        issuer: Address,
        wallet: Address,
        policy_id: U256,
    ) -> Result<(), Error> {
        issuer.require_auth();
        let key = DataKey::Pass(wallet, policy_id.clone());
        let pass: Pass = env
            .storage()
            .persistent()
            .get(&key)
            .ok_or(Error::PassNotFound)?;
        if pass.issuer != issuer {
            return Err(Error::NotPolicyIssuer);
        }
        env.storage().persistent().remove(&key);
        PassRevoked {
            policy_id,
            nullifier: pass.nullifier,
        }
        .publish(&env);
        Ok(())
    }

    // ---- wallet ---------------------------------------------------------------------------

    /// Verify an eligibility proof for `wallet` and store a pass for the policy.
    /// Checks, in order: wallet auth, walletHash, policy registered and active, issuer root
    /// recent, expiry in the future, nullifier unused (or a renewal), proof valid.
    ///
    /// Renewal: the wallet that holds the pass made with this nullifier may prove again with a
    /// later expiry, before or after the old pass expires. The circuit caps the expiry at the
    /// credential's own. A revoked pass is gone, so its credential can't renew.
    pub fn prove(
        env: Env,
        wallet: Address,
        policy_id: U256,
        proof: Proof,
        public_inputs: Vec<U256>,
    ) -> Result<Pass, Error> {
        wallet.require_auth();
        if public_inputs.len() != PUBLIC_INPUTS {
            return Err(Error::WrongPublicInputCount);
        }
        // Bn254Fr reduces mod r silently; a non-canonical copy of a nullifier would verify
        // but not match the stored one. Reject anything >= r.
        let r = U256::from_be_bytes(&env, &soroban_sdk::Bytes::from_array(&env, &FR_MODULUS_BE));
        for x in public_inputs.iter() {
            if x >= r {
                return Err(Error::NonCanonicalInput);
            }
        }
        let [in_policy, in_wallet, nullifier, in_expiry, in_root] =
            core::array::from_fn(|i| public_inputs.get_unchecked(i as u32));

        // 2. bound to the caller's wallet
        if in_wallet != munis_shared::wallet_hash(&env, &wallet) {
            return Err(Error::WalletMismatch);
        }
        // 3. policy
        if in_policy != policy_id {
            return Err(Error::PolicyNotFound);
        }
        let policy = Self::policy(env.clone(), policy_id.clone())?;
        if !policy.active {
            return Err(Error::PolicyInactive);
        }
        // 4. issuer root
        let roots: Vec<RootEntry> = env
            .storage()
            .persistent()
            .get(&DataKey::Roots(policy.issuer.clone()))
            .ok_or(Error::IssuerNotRegistered)?;
        if !roots.iter().any(|e| e.root == in_root) {
            return Err(Error::UnknownRoot);
        }
        // 5. expiry
        let expiry = u64_of(&in_expiry).ok_or(Error::BadExpiry)?;
        let now = env.ledger().timestamp();
        if expiry <= now {
            return Err(Error::Expired);
        }
        // 6. nullifier
        let nkey = DataKey::Nullifier(nullifier.clone());
        if env.storage().persistent().has(&nkey) {
            let renews = Self::pass(env.clone(), wallet.clone(), policy_id.clone())
                .is_some_and(|p| p.nullifier == nullifier && expiry > p.expiry);
            if !renews {
                return Err(Error::NullifierUsed);
            }
        }
        // 7. proof
        let vk: VerificationKey = env
            .storage()
            .instance()
            .get(&DataKey::VerifyingKey)
            .unwrap();
        let mut fr = Vec::new(&env);
        for x in public_inputs.iter() {
            fr.push_back(Bn254Fr::from_u256(x));
        }
        if groth16::verify(&env, &vk, &proof, &fr) != Some(true) {
            return Err(Error::InvalidProof);
        }

        // The nullifier only needs to stay live as long as the pass. After that it may be
        // archived, but an archived entry is restored (never dropped) when read, so it still
        // blocks reuse. See tests/archival.rs and docs/costs.md.
        env.storage().persistent().set(&nkey, &());
        bump(
            &env,
            &nkey,
            ledgers_until(&env, expiry).saturating_add(NULLIFIER_MARGIN_LEDGERS),
        );
        let pass = Pass {
            expiry,
            nullifier: nullifier.clone(),
            issuer: policy.issuer,
        };
        let pkey = DataKey::Pass(wallet, policy_id.clone());
        env.storage().persistent().set(&pkey, &pass);
        bump(&env, &pkey, ledgers_until(&env, expiry));
        PassIssued {
            policy_id,
            nullifier,
            expiry,
        }
        .publish(&env);
        Ok(pass)
    }

    /// The wallet's pass for a policy, if any (expired passes included until their TTL lapses).
    pub fn pass(env: Env, wallet: Address, policy_id: U256) -> Option<Pass> {
        env.storage()
            .persistent()
            .get(&DataKey::Pass(wallet, policy_id))
    }

    /// True if `wallet` holds an unexpired pass for the policy, or is a contract approved by
    /// the policy's issuer. False for unknown or inactive policies.
    pub fn is_eligible(env: Env, wallet: Address, policy_id: U256) -> bool {
        let Some(policy) = env
            .storage()
            .persistent()
            .get::<_, PolicyInfo>(&DataKey::Policy(policy_id.clone()))
        else {
            return false;
        };
        if !policy.active {
            return false;
        }
        if let Some(pass) = Self::pass(env.clone(), wallet.clone(), policy_id)
            && pass.expiry > env.ledger().timestamp()
        {
            return true;
        }
        env.storage()
            .persistent()
            .has(&DataKey::Approved(policy.issuer, wallet))
    }
}

/// BN254 scalar field modulus r, big-endian.
const FR_MODULUS_BE: [u8; 32] = [
    0x30, 0x64, 0x4e, 0x72, 0xe1, 0x31, 0xa0, 0x29, 0xb8, 0x50, 0x45, 0xb6, 0x81, 0x81, 0x58, 0x5d,
    0x28, 0x33, 0xe8, 0x48, 0x79, 0xb9, 0x70, 0x91, 0x43, 0xe1, 0xf5, 0x93, 0xf0, 0x00, 0x00, 0x01,
];

/// `x` as a u64, or None if it doesn't fit.
fn u64_of(x: &U256) -> Option<u64> {
    let b = x.to_be_bytes();
    if (0..24).any(|i| b.get_unchecked(i) != 0) {
        return None;
    }
    let mut v = 0u64;
    for i in 24..32 {
        v = (v << 8) | b.get_unchecked(i) as u64;
    }
    Some(v)
}

/// Ledgers from now until the timestamp `expiry` (LEDGER_SECONDS each, rounded up), capped at the
/// network's max TTL.
fn ledgers_until(env: &Env, expiry: u64) -> u32 {
    let secs = expiry.saturating_sub(env.ledger().timestamp());
    let ledgers = secs / LEDGER_SECONDS + 1;
    ledgers.min(env.storage().max_ttl() as u64) as u32
}

/// Extend a persistent entry's TTL to at least `ledgers`.
fn bump(env: &Env, key: &DataKey, ledgers: u32) {
    let ledgers = ledgers.min(env.storage().max_ttl());
    env.storage().persistent().extend_ttl(key, ledgers, ledgers);
}
