//! What happens to a used nullifier after its TTL runs out (state archival)?
//!
//! The Soroban host never treats an archived persistent entry as missing: a contract read of
//! it fails until the entry is restored, and a restore brings back the same value. So a used
//! nullifier can't be silently forgotten by letting its TTL lapse. (On the network, RPC
//! simulation restores archived entries in the footprint automatically since Protocol 23, and
//! the retried `prove` then fails with `NullifierUsed`.)

use munis_registry::Error;
use munis_tests::*;
use soroban_sdk::testutils::Ledger;

#[test]
fn archived_nullifier_cannot_be_reused() {
    let w = World::new();
    w.prove_a();

    // Move past every TTL the registry set (nullifier and pass), keeping wall-clock time before
    // the proof's expiry so only archival is being tested.
    let max = w.env.storage().max_ttl();
    w.env.ledger().with_mut(|l| l.sequence_number += max + 1);

    // Same credential + policy from wallet B: same nullifier, whose entry is now archived.
    let r = w.registry.try_prove(
        &w.wallet_b,
        &w.policy_id,
        &proof(&w.env, &w.f.b),
        &inputs(&w.env, &w.f.b),
    );
    assert_eq!(r, Err(Ok(Error::NullifierUsed)));
}
