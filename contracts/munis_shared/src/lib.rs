#![no_std]
//! Hashes shared by Munis contracts. Each must match its twin in `scripts/lib/hash.mjs`
//! and the circuits exactly; `tests/parity.rs` checks that against circomlibjs vectors.

pub mod groth16;

use soroban_poseidon::poseidon_hash;
use soroban_sdk::address_payload::AddressPayload;
use soroban_sdk::{
    Address, Bytes, BytesN, Env, U256, Vec, crypto::bn254::Bn254Fr,
};

/// circomlib-compatible Poseidon over BN254 for 1 to 5 inputs.
pub fn poseidon(env: &Env, inputs: &Vec<U256>) -> U256 {
    match inputs.len() {
        1 => poseidon_hash::<2, Bn254Fr>(env, inputs),
        2 => poseidon_hash::<3, Bn254Fr>(env, inputs),
        3 => poseidon_hash::<4, Bn254Fr>(env, inputs),
        4 => poseidon_hash::<5, Bn254Fr>(env, inputs),
        5 => poseidon_hash::<6, Bn254Fr>(env, inputs),
        _ => panic!("poseidon supports 1 to 5 inputs"),
    }
}

/// The 32-byte payload of a G... account or C... contract address.
/// Panics for muxed or other address kinds.
pub fn address_payload(address: &Address) -> BytesN<32> {
    match address.to_payload() {
        Some(AddressPayload::AccountIdPublicKeyEd25519(b)) => b,
        Some(AddressPayload::ContractIdHash(b)) => b,
        None => panic!("unsupported address kind"),
    }
}

/// walletHash = Poseidon(addr_hi, addr_lo): the 32-byte address payload split into two
/// 16-byte big-endian halves, so each half fits in the BN254 scalar field.
pub fn wallet_hash(env: &Env, address: &Address) -> U256 {
    let payload: Bytes = address_payload(address).into();
    let half = |range: core::ops::Range<u32>| {
        let mut b = Bytes::from_array(env, &[0u8; 16]);
        b.append(&payload.slice(range));
        U256::from_be_bytes(env, &b)
    };
    let inputs = soroban_sdk::vec![env, half(0..16), half(16..32)];
    // Width 3 directly (not `poseidon`), so contracts only link one parameter table.
    poseidon_hash::<3, Bn254Fr>(env, &inputs)
}
