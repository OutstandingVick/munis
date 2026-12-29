//! Test harness: deploys the full Munis stack in a test `Env`, with OpenZeppelin's unmodified
//! RWA token and compliance contracts (wasm in `contracts/vendor/oz`), and loads proof fixtures
//! from `tests/data/fixtures.json` (regenerate with `node scripts/gen-test-fixtures.mjs`).

use demo_pool::{DemoPool, DemoPoolClient};
use munis_identity_verifier::MunisIdentityVerifier;
use munis_registry::{MunisRegistry, MunisRegistryClient};
use munis_shared::groth16::{Proof, VerificationKey};
use serde::Deserialize;
use soroban_sdk::{
    Address, Bytes, BytesN, Env, String, U256, Vec,
    crypto::bn254::{Bn254G1Affine, Bn254G2Affine},
    testutils::{Address as _, Ledger},
};

pub mod oz_token {
    soroban_sdk::contractimport!(file = "../vendor/oz/rwa_token_example.wasm");
}
pub mod oz_compliance {
    soroban_sdk::contractimport!(file = "../vendor/oz/rwa_compliance_example.wasm");
}

/// Ledger time used by tests: before the fixture pass expiry (1_800_000_000).
pub const NOW: u64 = 1_790_000_000;

#[derive(Deserialize)]
pub struct VkJson {
    pub alpha: std::string::String,
    pub beta: std::string::String,
    pub gamma: std::string::String,
    pub delta: std::string::String,
    pub ic: std::vec::Vec<std::string::String>,
}
#[derive(Deserialize, Clone)]
pub struct ProofJson {
    pub a: std::string::String,
    pub b: std::string::String,
    pub c: std::string::String,
}
#[derive(Deserialize, Clone)]
pub struct ProvedJson {
    pub wallet: std::string::String,
    pub proof: ProofJson,
    pub public_inputs: std::vec::Vec<std::string::String>,
}
#[derive(Deserialize)]
pub struct Fixtures {
    pub vk: VkJson,
    pub policy_id: std::string::String,
    pub issuer_root: std::string::String,
    pub expiry: u64,
    pub a: ProvedJson,
    pub b: ProvedJson,
    /// A's credential and wallet again, with a later expiry.
    pub a_renewed: ProvedJson,
    pub renewed_expiry: u64,
}

pub fn fixtures() -> Fixtures {
    serde_json::from_str(include_str!("../tests/data/fixtures.json")).unwrap()
}

fn hex<const N: usize>(s: &str) -> [u8; N] {
    assert_eq!(s.len(), N * 2);
    core::array::from_fn(|i| u8::from_str_radix(&s[2 * i..2 * i + 2], 16).unwrap())
}

pub fn g1(env: &Env, s: &str) -> Bn254G1Affine {
    Bn254G1Affine::from_bytes(BytesN::from_array(env, &hex::<64>(s)))
}
pub fn g2(env: &Env, s: &str) -> Bn254G2Affine {
    Bn254G2Affine::from_bytes(BytesN::from_array(env, &hex::<128>(s)))
}

/// Decimal string -> U256.
pub fn u256(env: &Env, dec: &str) -> U256 {
    let mut be = [0u8; 32];
    for d in dec.bytes() {
        let mut carry = (d - b'0') as u32;
        for byte in be.iter_mut().rev() {
            let v = (*byte as u32) * 10 + carry;
            *byte = v as u8;
            carry = v >> 8;
        }
        assert_eq!(carry, 0);
    }
    U256::from_be_bytes(env, &Bytes::from_array(env, &be))
}

pub fn vk(env: &Env, f: &Fixtures) -> VerificationKey {
    let mut ic = Vec::new(env);
    for p in &f.vk.ic {
        ic.push_back(g1(env, p));
    }
    VerificationKey {
        alpha: g1(env, &f.vk.alpha),
        beta: g2(env, &f.vk.beta),
        gamma: g2(env, &f.vk.gamma),
        delta: g2(env, &f.vk.delta),
        ic,
    }
}

pub fn proof(env: &Env, p: &ProvedJson) -> Proof {
    Proof {
        a: g1(env, &p.proof.a),
        b: g2(env, &p.proof.b),
        c: g1(env, &p.proof.c),
    }
}

pub fn inputs(env: &Env, p: &ProvedJson) -> Vec<U256> {
    let mut v = Vec::new(env);
    for s in &p.public_inputs {
        v.push_back(u256(env, s));
    }
    v
}

pub fn address(env: &Env, strkey: &str) -> Address {
    Address::from_str(env, strkey)
}

/// Everything deployed and wired: issuer registered with the fixture root, policy registered,
/// token pointed at the Munis identity verifier. The pool is NOT approved yet.
pub struct World<'a> {
    pub env: Env,
    pub f: Fixtures,
    pub admin: Address,
    pub issuer: Address,
    pub policy_id: U256,
    pub registry: MunisRegistryClient<'a>,
    pub verifier: Address,
    pub token: oz_token::Client<'a>,
    pub pool: DemoPoolClient<'a>,
    pub wallet_a: Address,
    pub wallet_b: Address,
}

pub struct Options {
    pub mock_auths: bool,
    pub publish_root: bool,
    pub register_policy: bool,
}
impl Default for Options {
    fn default() -> Self {
        Self {
            mock_auths: true,
            publish_root: true,
            register_policy: true,
        }
    }
}

impl Default for World<'_> {
    fn default() -> Self {
        Self::new()
    }
}

impl World<'_> {
    pub fn new() -> Self {
        Self::with(Options::default())
    }

    pub fn with(o: Options) -> Self {
        let env = Env::default();
        env.cost_estimate().budget().reset_unlimited();
        env.ledger().set_timestamp(NOW);
        if o.mock_auths {
            env.mock_all_auths();
        }
        let f = fixtures();
        let admin = Address::generate(&env);
        let issuer = Address::generate(&env);
        let policy_id = u256(&env, &f.policy_id);

        let registry_id = env.register(MunisRegistry, (admin.clone(), vk(&env, &f)));
        let registry = MunisRegistryClient::new(&env, &registry_id);
        if o.mock_auths {
            registry.register_issuer(&issuer);
            if o.publish_root {
                registry.publish_root(&issuer, &u256(&env, &f.issuer_root));
            }
            if o.register_policy {
                registry.register_policy(
                    &issuer,
                    &policy_id,
                    &String::from_str(&env, "18+ NG/GB/DE/FR/CH tier 2+"),
                );
            }
        }

        let verifier = env.register(
            MunisIdentityVerifier,
            (registry_id.clone(), policy_id.clone()),
        );
        let compliance_id = env.register(oz_compliance::WASM, (admin.clone(), admin.clone()));
        let token_id = env.register(
            oz_token::WASM,
            (
                String::from_str(&env, "Munis Demo T-Bill"),
                String::from_str(&env, "MTB"),
                admin.clone(),
                admin.clone(),
                compliance_id.clone(),
                verifier.clone(),
            ),
        );
        let token = oz_token::Client::new(&env, &token_id);
        if o.mock_auths {
            oz_compliance::Client::new(&env, &compliance_id)
                .bind_tokens(&soroban_sdk::vec![&env, token_id.clone()], &admin);
        }
        let pool_id = env.register(DemoPool, (token_id.clone(),));
        let pool = DemoPoolClient::new(&env, &pool_id);

        let wallet_a = address(&env, &f.a.wallet);
        let wallet_b = address(&env, &f.b.wallet);
        World {
            env,
            f,
            admin,
            issuer,
            policy_id,
            registry,
            verifier,
            token,
            pool,
            wallet_a,
            wallet_b,
        }
    }

    /// Wallet A proves with its own fixture proof.
    pub fn prove_a(&self) -> munis_registry::Pass {
        self.registry.prove(
            &self.wallet_a,
            &self.policy_id,
            &proof(&self.env, &self.f.a),
            &inputs(&self.env, &self.f.a),
        )
    }

    /// Wallet A proves again with the same credential and a later expiry.
    pub fn try_renew_a(&self) -> Result<munis_registry::Pass, munis_registry::Error> {
        match self.registry.try_prove(
            &self.wallet_a,
            &self.policy_id,
            &proof(&self.env, &self.f.a_renewed),
            &inputs(&self.env, &self.f.a_renewed),
        ) {
            Ok(pass) => Ok(pass.unwrap()),
            Err(e) => Err(e.unwrap()),
        }
    }

    pub fn mint(&self, to: &Address, amount: i128) {
        self.token.mint(to, &amount, &self.admin);
    }
}
