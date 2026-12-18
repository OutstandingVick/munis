//! Munis end to end: registry + identity verifier + OpenZeppelin RWA token + demo pool.

use munis_registry::Error;
use munis_tests::*;
use soroban_sdk::{
    Address, String,
    testutils::{Address as _, Ledger},
};

fn err(code: u32) -> soroban_sdk::Error {
    soroban_sdk::Error::from_contract_error(code)
}

// ---- happy path ---------------------------------------------------------------------------

#[test]
fn eligible_wallet_proves_receives_deposits_and_withdraws() {
    let w = World::new();
    let pass = w.prove_a();
    assert_eq!(pass.expiry, w.f.expiry);
    assert_eq!(pass.issuer, w.issuer);
    assert!(w.registry.is_eligible(&w.wallet_a, &w.policy_id));

    w.mint(&w.wallet_a, 1_000);
    assert_eq!(w.token.balance(&w.wallet_a), 1_000);

    w.registry.approve_contract(&w.issuer, &w.pool.address);
    assert_eq!(w.pool.deposit(&w.wallet_a, &600), 600);
    assert_eq!(w.token.balance(&w.pool.address), 600);
    assert_eq!(w.pool.balance_of(&w.wallet_a), 600);

    assert_eq!(w.pool.withdraw(&w.wallet_a, &250), 350);
    assert_eq!(w.token.balance(&w.wallet_a), 650);
    assert_eq!(w.token.balance(&w.pool.address), 350);
}

#[test]
fn no_public_identity_registry_is_needed() {
    // The token's only identity dependency is the Munis verifier.
    let w = World::new();
    assert_eq!(w.token.identity_verifier(), w.verifier);
    w.prove_a();
    w.mint(&w.wallet_a, 1);
}

// ---- prove: each check fails with its own error -------------------------------------------

#[test]
fn proof_for_a_different_wallet_fails() {
    let w = World::new();
    // A's proof (walletHash = A) submitted by B.
    let r = w.registry.try_prove(
        &w.wallet_b,
        &w.policy_id,
        &proof(&w.env, &w.f.a),
        &inputs(&w.env, &w.f.a),
    );
    assert_eq!(r, Err(Ok(Error::WalletMismatch)));
}

#[test]
fn missing_wallet_auth_fails() {
    let w = World::with(Options {
        mock_auths: false,
        ..Default::default()
    });
    // Set up issuer, root and policy with auths mocked only for those calls.
    w.env.mock_all_auths();
    w.registry.register_issuer(&w.issuer);
    w.registry
        .publish_root(&w.issuer, &u256(&w.env, &w.f.issuer_root));
    w.registry
        .register_policy(&w.issuer, &w.policy_id, &String::from_str(&w.env, "p"));
    w.env.set_auths(&[]);

    let r = w.registry.try_prove(
        &w.wallet_a,
        &w.policy_id,
        &proof(&w.env, &w.f.a),
        &inputs(&w.env, &w.f.a),
    );
    assert!(
        matches!(r, Err(Err(_))),
        "expected an auth failure, got {r:?}"
    );
    assert!(w.registry.pass(&w.wallet_a, &w.policy_id).is_none());
}

#[test]
fn unregistered_policy_fails() {
    let w = World::with(Options {
        register_policy: false,
        ..Default::default()
    });
    assert_eq!(
        w.registry.try_prove(
            &w.wallet_a,
            &w.policy_id,
            &proof(&w.env, &w.f.a),
            &inputs(&w.env, &w.f.a)
        ),
        Err(Ok(Error::PolicyNotFound))
    );
}

#[test]
fn policy_id_argument_must_match_the_proof() {
    let w = World::new();
    let other = u256(&w.env, "42");
    assert_eq!(
        w.registry.try_prove(
            &w.wallet_a,
            &other,
            &proof(&w.env, &w.f.a),
            &inputs(&w.env, &w.f.a)
        ),
        Err(Ok(Error::PolicyNotFound))
    );
}

#[test]
fn inactive_policy_fails() {
    let w = World::new();
    w.registry
        .set_policy_active(&w.issuer, &w.policy_id, &false);
    assert_eq!(
        w.registry.try_prove(
            &w.wallet_a,
            &w.policy_id,
            &proof(&w.env, &w.f.a),
            &inputs(&w.env, &w.f.a)
        ),
        Err(Ok(Error::PolicyInactive))
    );
}

#[test]
fn never_published_root_fails() {
    let w = World::with(Options {
        publish_root: false,
        ..Default::default()
    });
    w.registry.publish_root(&w.issuer, &u256(&w.env, "12345"));
    assert_eq!(
        w.registry.try_prove(
            &w.wallet_a,
            &w.policy_id,
            &proof(&w.env, &w.f.a),
            &inputs(&w.env, &w.f.a)
        ),
        Err(Ok(Error::UnknownRoot))
    );
}

#[test]
fn stale_root_fails_after_ten_newer_roots() {
    let w = World::new();
    for i in 0..9u32 {
        w.registry
            .publish_root(&w.issuer, &u256(&w.env, &(1000 + i).to_string()));
    }
    // 9 newer roots: still in the last 10.
    assert!(
        w.registry
            .try_prove(
                &w.wallet_a,
                &w.policy_id,
                &proof(&w.env, &w.f.a),
                &inputs(&w.env, &w.f.a)
            )
            .is_ok()
    );

    // Fresh world, 10 newer roots: pushed out.
    let w = World::new();
    for i in 0..10u32 {
        w.registry
            .publish_root(&w.issuer, &u256(&w.env, &(1000 + i).to_string()));
    }
    assert_eq!(w.registry.roots(&w.issuer).len(), 10);
    assert_eq!(
        w.registry.try_prove(
            &w.wallet_a,
            &w.policy_id,
            &proof(&w.env, &w.f.a),
            &inputs(&w.env, &w.f.a)
        ),
        Err(Ok(Error::UnknownRoot))
    );
}

#[test]
fn expired_at_proof_time_fails() {
    let w = World::new();
    w.env.ledger().set_timestamp(w.f.expiry);
    assert_eq!(
        w.registry.try_prove(
            &w.wallet_a,
            &w.policy_id,
            &proof(&w.env, &w.f.a),
            &inputs(&w.env, &w.f.a)
        ),
        Err(Ok(Error::Expired))
    );
}

#[test]
fn reused_nullifier_fails() {
    let w = World::new();
    w.prove_a();
    // Same credential and policy, bound to wallet B: same nullifier.
    assert_eq!(w.f.a.public_inputs[2], w.f.b.public_inputs[2]);
    assert_eq!(
        w.registry.try_prove(
            &w.wallet_b,
            &w.policy_id,
            &proof(&w.env, &w.f.b),
            &inputs(&w.env, &w.f.b)
        ),
        Err(Ok(Error::NullifierUsed))
    );
}

#[test]
fn tampered_proof_fails() {
    let w = World::new();
    let mut p = proof(&w.env, &w.f.a);
    core::mem::swap(&mut p.a, &mut p.c);
    assert_eq!(
        w.registry
            .try_prove(&w.wallet_a, &w.policy_id, &p, &inputs(&w.env, &w.f.a)),
        Err(Ok(Error::InvalidProof))
    );
}

#[test]
fn non_canonical_public_input_fails() {
    // nullifier + r reduces to the same field element: it would verify but bypass the
    // used-nullifier check. It must be rejected.
    let w = World::new();
    w.prove_a();
    let mut ins = inputs(&w.env, &w.f.b);
    let r = u256(
        &w.env,
        "21888242871839275222246405745257275088548364400416034343698204186575808495617",
    );
    ins.set(2, ins.get(2).unwrap().add(&r));
    assert_eq!(
        w.registry
            .try_prove(&w.wallet_b, &w.policy_id, &proof(&w.env, &w.f.b), &ins),
        Err(Ok(Error::NonCanonicalInput))
    );
}

#[test]
fn wrong_public_input_count_fails() {
    let w = World::new();
    let mut ins = inputs(&w.env, &w.f.a);
    ins.pop_back();
    assert_eq!(
        w.registry
            .try_prove(&w.wallet_a, &w.policy_id, &proof(&w.env, &w.f.a), &ins),
        Err(Ok(Error::WrongPublicInputCount))
    );
}

// ---- token level ----------------------------------------------------------------------------

#[test]
fn non_eligible_wallet_cannot_receive_mint_or_transfer() {
    let w = World::new();
    assert!(w.token.try_mint(&w.wallet_b, &1, &w.admin).is_err());
    w.prove_a();
    w.mint(&w.wallet_a, 10);
    assert!(
        w.token
            .try_transfer(
                &w.wallet_a,
                &soroban_sdk::MuxedAddress::from(w.wallet_b.clone()),
                &5
            )
            .is_err()
    );
    assert_eq!(w.token.balance(&w.wallet_b), 0);
}

#[test]
fn token_rejection_is_the_munis_not_eligible_error() {
    let w = World::new();
    let r = w.token.try_mint(&w.wallet_b, &1, &w.admin);
    assert_eq!(
        r.unwrap_err(),
        Ok(err(munis_identity_verifier::Error::NotEligible as u32))
    );
}

#[test]
fn expired_pass_blocks_transfers() {
    let w = World::new();
    w.prove_a();
    w.mint(&w.wallet_a, 10);
    w.registry.approve_contract(&w.issuer, &w.pool.address);
    w.env.ledger().set_timestamp(w.f.expiry);
    assert!(!w.registry.is_eligible(&w.wallet_a, &w.policy_id));
    assert!(w.pool.try_deposit(&w.wallet_a, &5).is_err());
    assert!(w.token.try_mint(&w.wallet_a, &1, &w.admin).is_err());
}

#[test]
fn revoked_pass_blocks_transfers_and_cannot_reprove() {
    let w = World::new();
    w.prove_a();
    w.mint(&w.wallet_a, 10);
    w.registry.approve_contract(&w.issuer, &w.pool.address);
    w.registry.revoke(&w.issuer, &w.wallet_a, &w.policy_id);
    assert!(!w.registry.is_eligible(&w.wallet_a, &w.policy_id));
    assert!(w.pool.try_deposit(&w.wallet_a, &5).is_err());
    assert!(w.token.try_mint(&w.wallet_a, &1, &w.admin).is_err());
    // Nullifier stays used.
    assert_eq!(
        w.registry.try_prove(
            &w.wallet_a,
            &w.policy_id,
            &proof(&w.env, &w.f.a),
            &inputs(&w.env, &w.f.a)
        ),
        Err(Ok(Error::NullifierUsed))
    );
}

#[test]
fn only_the_issuer_can_revoke() {
    let w = World::new();
    w.prove_a();
    let other = Address::generate(&w.env);
    w.registry.register_issuer(&other);
    assert_eq!(
        w.registry.try_revoke(&other, &w.wallet_a, &w.policy_id),
        Err(Ok(Error::NotPolicyIssuer))
    );
}

#[test]
fn pool_cannot_receive_until_approved() {
    let w = World::new();
    w.prove_a();
    w.mint(&w.wallet_a, 10);
    assert!(!w.registry.is_eligible(&w.pool.address, &w.policy_id));
    assert!(w.pool.try_deposit(&w.wallet_a, &5).is_err());
    assert_eq!(w.token.balance(&w.pool.address), 0);

    w.registry.approve_contract(&w.issuer, &w.pool.address);
    w.pool.deposit(&w.wallet_a, &5);
    assert_eq!(w.token.balance(&w.pool.address), 5);

    w.registry.unapprove_contract(&w.issuer, &w.pool.address);
    assert!(w.pool.try_withdraw(&w.wallet_a, &5).is_err());
}

#[test]
fn removed_issuer_roots_stop_working() {
    let w = World::new();
    w.registry.remove_issuer(&w.issuer);
    assert_eq!(
        w.registry.try_prove(
            &w.wallet_a,
            &w.policy_id,
            &proof(&w.env, &w.f.a),
            &inputs(&w.env, &w.f.a)
        ),
        Err(Ok(Error::IssuerNotRegistered))
    );
}

#[test]
fn admin_functions_need_admin_auth() {
    let w = World::new();
    w.env.set_auths(&[]);
    assert!(
        w.registry
            .try_register_issuer(&Address::generate(&w.env))
            .is_err()
    );
}

// ---- cost -----------------------------------------------------------------------------------

/// CPU and memory of one full `prove` (auth, walletHash, checks, Groth16, storage writes).
/// Run with `--nocapture` to print; recorded in docs/costs.md.
#[test]
fn prove_cost() {
    let w = World::new();
    let (p, i) = (proof(&w.env, &w.f.a), inputs(&w.env, &w.f.a));
    w.env.cost_estimate().budget().reset_default();
    w.registry.prove(&w.wallet_a, &w.policy_id, &p, &i);
    let b = w.env.cost_estimate().budget();
    let (cpu, mem) = (b.cpu_instruction_cost(), b.memory_bytes_cost());
    println!("prove: cpu={cpu} mem={mem}");
    assert!(cpu < 200_000_000 && mem < 20 * 1024 * 1024);
}
