//! demo_pool edge cases.

use demo_pool::Error;
use munis_tests::*;

fn funded() -> World<'static> {
    let w = World::new();
    w.prove_a();
    w.mint(&w.wallet_a, 100);
    w.registry.approve_contract(&w.issuer, &w.pool.address);
    w
}

#[test]
fn zero_or_negative_amounts_are_rejected() {
    let w = funded();
    assert_eq!(
        w.pool.try_deposit(&w.wallet_a, &0),
        Err(Ok(Error::InvalidAmount))
    );
    assert_eq!(
        w.pool.try_withdraw(&w.wallet_a, &-1),
        Err(Ok(Error::InvalidAmount))
    );
}

#[test]
fn cannot_withdraw_more_than_deposited() {
    let w = funded();
    w.pool.deposit(&w.wallet_a, &40);
    assert_eq!(
        w.pool.try_withdraw(&w.wallet_a, &41),
        Err(Ok(Error::InsufficientShares))
    );
    assert_eq!(w.pool.withdraw(&w.wallet_a, &40), 0);
    assert_eq!(w.pool.total_shares(), 0);
}

#[test]
fn shares_track_deposits() {
    let w = funded();
    w.pool.deposit(&w.wallet_a, &30);
    w.pool.deposit(&w.wallet_a, &20);
    assert_eq!(w.pool.balance_of(&w.wallet_a), 50);
    assert_eq!(w.pool.total_shares(), 50);
    assert_eq!(w.token.balance(&w.pool.address), 50);
}
