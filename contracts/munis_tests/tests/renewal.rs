//! A holder can extend their own pass with the same credential. Nobody else can use it, an old
//! proof can't be replayed, and a revoked holder can't come back.

use munis_registry::Error;
use munis_tests::*;
use soroban_sdk::testutils::Ledger;

#[test]
fn renewal_before_expiry_extends_the_pass() {
    let w = World::new();
    let first = w.prove_a();
    let second = w.try_renew_a().unwrap();
    assert_eq!(second.expiry, w.f.renewed_expiry);
    assert!(second.expiry > first.expiry);
    assert_eq!(second.nullifier, first.nullifier);
}

#[test]
fn renewal_after_expiry_restores_eligibility() {
    let w = World::new();
    w.prove_a();
    w.mint(&w.wallet_a, 10);
    w.env.ledger().set_timestamp(w.f.expiry);
    assert!(w.token.try_mint(&w.wallet_a, &1, &w.admin).is_err());

    w.try_renew_a().unwrap();
    assert!(w.registry.is_eligible(&w.wallet_a, &w.policy_id));
    w.mint(&w.wallet_a, 1);
    assert_eq!(w.token.balance(&w.wallet_a), 11);
}

#[test]
fn renewed_pass_still_expires() {
    let w = World::new();
    w.prove_a();
    w.try_renew_a().unwrap();
    w.env.ledger().set_timestamp(w.f.renewed_expiry);
    assert!(!w.registry.is_eligible(&w.wallet_a, &w.policy_id));
}

#[test]
fn replaying_the_current_or_an_older_proof_fails() {
    let w = World::new();
    w.prove_a();
    let replay_first = || {
        w.registry.try_prove(
            &w.wallet_a,
            &w.policy_id,
            &proof(&w.env, &w.f.a),
            &inputs(&w.env, &w.f.a),
        )
    };
    assert_eq!(replay_first(), Err(Ok(Error::NullifierUsed)));
    w.try_renew_a().unwrap();
    assert_eq!(w.try_renew_a(), Err(Error::NullifierUsed));
    assert_eq!(replay_first(), Err(Ok(Error::NullifierUsed)));
}

#[test]
fn renewing_does_not_let_another_wallet_in() {
    let w = World::new();
    w.prove_a();
    w.try_renew_a().unwrap();
    assert_eq!(
        w.registry.try_prove(
            &w.wallet_b,
            &w.policy_id,
            &proof(&w.env, &w.f.b),
            &inputs(&w.env, &w.f.b),
        ),
        Err(Ok(Error::NullifierUsed))
    );
}

#[test]
fn revoked_holder_cannot_renew() {
    let w = World::new();
    w.prove_a();
    w.registry.revoke(&w.issuer, &w.wallet_a, &w.policy_id);
    assert_eq!(w.try_renew_a(), Err(Error::NullifierUsed));
    assert!(!w.registry.is_eligible(&w.wallet_a, &w.policy_id));
}

#[test]
fn renewal_needs_a_recent_root() {
    // An issuer that drops a holder from its tree stops the renewal once old roots roll off.
    let w = World::new();
    w.prove_a();
    for i in 0..10u32 {
        w.registry
            .publish_root(&w.issuer, &u256(&w.env, &(1000 + i).to_string()));
    }
    assert_eq!(w.try_renew_a(), Err(Error::UnknownRoot));
}
