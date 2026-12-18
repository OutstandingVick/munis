//! Tests against a real circom/snarkjs fixture (circuits/multiplier, a*b=c, c=33).
//! Regenerate with circuits/multiplier/setup.sh. tests/data/cost5 is a 5-public-input probe
//! (circuits/cost5) used to measure verify cost.

use std::{fs, path::PathBuf, str::FromStr};

use ark_bn254::{Fq, Fq2, Fr as ArkFr};
use ark_ff::{BigInteger, PrimeField};
use munis_verifier::{Groth16Error, MunisVerifier, MunisVerifierClient, Proof, VerificationKey};
use serde::Deserialize;
use soroban_sdk::{
    Bytes, Env, U256, Vec,
    crypto::bn254::{Bn254Fr, Bn254G1Affine, Bn254G2Affine},
};

#[derive(Deserialize)]
struct VkJson {
    vk_alpha_1: [String; 3],
    vk_beta_2: [[String; 2]; 3],
    vk_gamma_2: [[String; 2]; 3],
    vk_delta_2: [[String; 2]; 3],
    #[serde(rename = "IC")]
    ic: std::vec::Vec<[String; 3]>,
}

#[derive(Deserialize)]
struct ProofJson {
    pi_a: [String; 3],
    pi_b: [[String; 2]; 3],
    pi_c: [String; 3],
}

fn read_in(dir: &str, name: &str) -> String {
    let p = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .join("tests/data")
        .join(dir)
        .join(name);
    fs::read_to_string(&p).unwrap_or_else(|e| panic!("{}: {e}", p.display()))
}

fn fq_be(v: &Fq) -> [u8; 32] {
    let b = v.into_bigint().to_bytes_be();
    let mut out = [0u8; 32];
    out[32 - b.len()..].copy_from_slice(&b);
    out
}

fn g1(env: &Env, p: &[String; 3]) -> Bn254G1Affine {
    let pt = ark_bn254::G1Affine::new(Fq::from_str(&p[0]).unwrap(), Fq::from_str(&p[1]).unwrap());
    let mut buf = [0u8; 64];
    buf[..32].copy_from_slice(&fq_be(&pt.x));
    buf[32..].copy_from_slice(&fq_be(&pt.y));
    Bn254G1Affine::from_array(env, &buf)
}

// snarkjs gives Fq2 as [c0, c1]; Soroban expects c1 || c0 for each coordinate.
fn g2(env: &Env, p: &[[String; 2]; 3]) -> Bn254G2Affine {
    let f = |s: &String| Fq::from_str(s).unwrap();
    let pt = ark_bn254::G2Affine::new(
        Fq2::new(f(&p[0][0]), f(&p[0][1])),
        Fq2::new(f(&p[1][0]), f(&p[1][1])),
    );
    let mut buf = [0u8; 128];
    buf[0..32].copy_from_slice(&fq_be(&pt.x.c1));
    buf[32..64].copy_from_slice(&fq_be(&pt.x.c0));
    buf[64..96].copy_from_slice(&fq_be(&pt.y.c1));
    buf[96..128].copy_from_slice(&fq_be(&pt.y.c0));
    Bn254G2Affine::from_array(env, &buf)
}

fn fr(env: &Env, s: &str) -> Bn254Fr {
    let n = <ArkFr as PrimeField>::BigInt::from_str(s).unwrap();
    let mut b = n.to_bytes_be();
    b.splice(0..0, std::iter::repeat_n(0u8, 32 - b.len()));
    Bn254Fr::from_u256(U256::from_be_bytes(env, &Bytes::from_slice(env, &b)))
}

fn vk(env: &Env) -> VerificationKey {
    vk_in(env, "multiplier")
}

fn vk_in(env: &Env, dir: &str) -> VerificationKey {
    let j: VkJson = serde_json::from_str(&read_in(dir, "verification_key.json")).unwrap();
    let mut ic = Vec::new(env);
    for p in &j.ic {
        ic.push_back(g1(env, p));
    }
    VerificationKey {
        alpha: g1(env, &j.vk_alpha_1),
        beta: g2(env, &j.vk_beta_2),
        gamma: g2(env, &j.vk_gamma_2),
        delta: g2(env, &j.vk_delta_2),
        ic,
    }
}

fn proof(env: &Env) -> Proof {
    proof_in(env, "multiplier")
}

fn proof_in(env: &Env, dir: &str) -> Proof {
    let j: ProofJson = serde_json::from_str(&read_in(dir, "proof.json")).unwrap();
    Proof {
        a: g1(env, &j.pi_a),
        b: g2(env, &j.pi_b),
        c: g1(env, &j.pi_c),
    }
}

fn inputs(env: &Env) -> Vec<Bn254Fr> {
    inputs_in(env, "multiplier")
}

fn inputs_in(env: &Env, dir: &str) -> Vec<Bn254Fr> {
    let j: std::vec::Vec<String> = serde_json::from_str(&read_in(dir, "public.json")).unwrap();
    let mut v = Vec::new(env);
    for s in &j {
        v.push_back(fr(env, s));
    }
    v
}

fn setup(env: &Env) -> MunisVerifierClient<'_> {
    let id = env.register(MunisVerifier, (vk(env),));
    MunisVerifierClient::new(env, &id)
}

#[test]
fn valid_proof_verifies() {
    let env = Env::default();
    let c = setup(&env);
    assert!(c.verify_proof(&proof(&env), &inputs(&env)));
}

#[test]
fn wrong_public_input_fails() {
    let env = Env::default();
    let c = setup(&env);
    let bad = soroban_sdk::vec![&env, fr(&env, "34")];
    assert!(!c.verify_proof(&proof(&env), &bad));
}

#[test]
fn tampered_proof_fails() {
    let env = Env::default();
    let c = setup(&env);
    let mut p = proof(&env);
    // Swap A and C: both valid curve points, but not a valid proof.
    core::mem::swap(&mut p.a, &mut p.c);
    assert!(!c.verify_proof(&p, &inputs(&env)));
}

#[test]
fn wrong_input_count_errors() {
    let env = Env::default();
    let c = setup(&env);
    let none = Vec::new(&env);
    assert_eq!(
        c.try_verify_proof(&proof(&env), &none),
        Err(Ok(Groth16Error::WrongPublicInputCount))
    );
}

#[test]
fn stores_verifying_key() {
    let env = Env::default();
    let c = setup(&env);
    assert_eq!(c.verification_key().ic.len(), 2);
}

/// Verify cost with 5 public inputs (the eligibility circuit's count), measured with the
/// local host budget. Run with `--nocapture` to see the numbers (recorded in docs/costs.md).
#[test]
fn five_input_verify_cost() {
    let env = Env::default();
    let id = env.register(MunisVerifier, (vk_in(&env, "cost5"),));
    let c = MunisVerifierClient::new(&env, &id);
    let (p, i) = (proof_in(&env, "cost5"), inputs_in(&env, "cost5"));
    env.cost_estimate().budget().reset_default();
    assert!(c.verify_proof(&p, &i));
    let b = env.cost_estimate().budget();
    let (cpu, mem) = (b.cpu_instruction_cost(), b.memory_bytes_cost());
    println!("verify_proof, 5 public inputs: cpu={cpu} mem={mem}");
    // Guard rails: half of the 400M instruction / 40 MiB memory per-tx limits.
    assert!(cpu < 200_000_000 && mem < 20 * 1024 * 1024);
}
