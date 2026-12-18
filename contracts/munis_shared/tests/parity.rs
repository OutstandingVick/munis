//! Poseidon and walletHash parity with circomlibjs.
//! Vectors: tests/data/parity.json, regenerate with `node scripts/gen-parity-vectors.mjs`.

use munis_shared::{poseidon, wallet_hash};
use serde::Deserialize;
use soroban_sdk::{Address, Bytes, Env, String as SString, U256, Vec};

#[derive(Deserialize)]
struct Vectors {
    poseidon: std::vec::Vec<PoseidonCase>,
    wallet_hash: std::vec::Vec<WalletCase>,
}
#[derive(Deserialize)]
struct PoseidonCase {
    inputs: std::vec::Vec<String>,
    hash: String,
}
#[derive(Deserialize)]
struct WalletCase {
    address: String,
    hash: String,
}

fn vectors() -> Vectors {
    serde_json::from_str(include_str!("data/parity.json")).unwrap()
}

/// Decimal string -> U256 (no bignum dependency: repeated multiply-add on 32 BE bytes).
fn u256(env: &Env, dec: &str) -> U256 {
    let mut be = [0u8; 32];
    for d in dec.bytes() {
        let mut carry = (d - b'0') as u32;
        for byte in be.iter_mut().rev() {
            let v = (*byte as u32) * 10 + carry;
            *byte = v as u8;
            carry = v >> 8;
        }
        assert_eq!(carry, 0, "overflow");
    }
    U256::from_be_bytes(env, &Bytes::from_array(env, &be))
}

#[test]
fn poseidon_matches_circomlib_for_1_2_4_and_5_inputs() {
    let env = Env::default();
    env.cost_estimate().budget().reset_unlimited();
    let v = vectors();
    let mut seen = [false; 6];
    for case in &v.poseidon {
        let mut inputs = Vec::new(&env);
        for s in &case.inputs {
            inputs.push_back(u256(&env, s));
        }
        assert_eq!(
            poseidon(&env, &inputs),
            u256(&env, &case.hash),
            "inputs {:?}",
            case.inputs
        );
        seen[case.inputs.len()] = true;
    }
    assert!(seen[1] && seen[2] && seen[4] && seen[5]);
}

#[test]
fn wallet_hash_matches_typescript() {
    let env = Env::default();
    env.cost_estimate().budget().reset_unlimited();
    let v = vectors();
    let (mut accounts, mut contracts) = (0, 0);
    for case in &v.wallet_hash {
        let addr = Address::from_string(&SString::from_str(&env, &case.address));
        assert_eq!(
            wallet_hash(&env, &addr),
            u256(&env, &case.hash),
            "{}",
            case.address
        );
        if case.address.starts_with('G') {
            accounts += 1
        } else {
            contracts += 1
        }
    }
    assert!(accounts >= 2 && contracts >= 2);
}
