#![no_std]
//! A minimal lending-style pool for the demo: users deposit the MTB T-bill token and withdraw
//! it again, 1 share per token. Not a money market (no borrowing, no interest).
//!
//! The pool does no identity checks of its own. The token does: every deposit is a transfer
//! to the pool, every withdrawal a transfer out of it, and the RWA token calls its identity
//! verifier (Munis) on both sides. So users need a Munis pass, and the pool itself needs to be
//! approved by the issuer (`approve_contract`).

use soroban_sdk::{
    Address, Env, contract, contracterror, contractevent, contractimpl, contracttype, token,
};

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    /// The amount is zero or negative.
    InvalidAmount = 1,
    /// The caller has fewer shares than they asked to withdraw.
    InsufficientShares = 2,
}

#[contracttype]
enum DataKey {
    Token,
    Shares(Address),
    TotalShares,
}

#[contractevent]
pub struct Deposited {
    #[topic]
    pub user: Address,
    pub amount: i128,
}

#[contractevent]
pub struct Withdrawn {
    #[topic]
    pub user: Address,
    pub amount: i128,
}

#[contract]
pub struct DemoPool;

#[contractimpl]
impl DemoPool {
    /// Create a pool for one token. The pool must be approved by the token's issuer in the
    /// Munis registry before it can receive the token.
    pub fn __constructor(env: Env, token: Address) {
        env.storage().instance().set(&DataKey::Token, &token);
    }

    /// The pooled token.
    pub fn token(env: Env) -> Address {
        env.storage().instance().get(&DataKey::Token).unwrap()
    }

    /// Move `amount` tokens from `from` into the pool for the same number of shares. The token
    /// checks `from` is eligible. Returns `from`'s new share balance.
    pub fn deposit(env: Env, from: Address, amount: i128) -> Result<i128, Error> {
        from.require_auth();
        if amount <= 0 {
            return Err(Error::InvalidAmount);
        }
        let pool = env.current_contract_address();
        token::TokenClient::new(&env, &Self::token(env.clone())).transfer(&from, &pool, &amount);
        let shares = Self::balance_of(env.clone(), from.clone()) + amount;
        Self::set_shares(&env, &from, shares, amount);
        Deposited { user: from, amount }.publish(&env);
        Ok(shares)
    }

    /// Burn `amount` of `to`'s shares and send the same number of tokens back. The token checks
    /// `to` is still eligible. Returns `to`'s remaining shares.
    pub fn withdraw(env: Env, to: Address, amount: i128) -> Result<i128, Error> {
        to.require_auth();
        if amount <= 0 {
            return Err(Error::InvalidAmount);
        }
        let shares = Self::balance_of(env.clone(), to.clone());
        if shares < amount {
            return Err(Error::InsufficientShares);
        }
        Self::set_shares(&env, &to, shares - amount, -amount);
        let pool = env.current_contract_address();
        token::TokenClient::new(&env, &Self::token(env.clone())).transfer(&pool, &to, &amount);
        Withdrawn { user: to, amount }.publish(&env);
        Ok(shares - amount)
    }

    /// `user`'s shares (0 if none).
    pub fn balance_of(env: Env, user: Address) -> i128 {
        env.storage()
            .persistent()
            .get(&DataKey::Shares(user))
            .unwrap_or(0)
    }

    /// All shares outstanding, equal to the tokens held.
    pub fn total_shares(env: Env) -> i128 {
        env.storage()
            .instance()
            .get(&DataKey::TotalShares)
            .unwrap_or(0)
    }

    /// Store `user`'s new share balance and move the total by `delta`.
    fn set_shares(env: &Env, user: &Address, shares: i128, delta: i128) {
        let key = DataKey::Shares(user.clone());
        env.storage().persistent().set(&key, &shares);
        env.storage()
            .persistent()
            .extend_ttl(&key, 17_280 * 30, 17_280 * 90);
        let total = Self::total_shares(env.clone()) + delta;
        env.storage().instance().set(&DataKey::TotalShares, &total);
    }
}
