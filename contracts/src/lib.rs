#![no_std]
use soroban_sdk::{contract, contractimpl, contracttype, contracterror, token, Address, Env, symbol_short};

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    NotInitialized = 1,
    AlreadyInitialized = 2,
    InsufficientCollateral = 3,
    InsufficientBalance = 4,
    NotLiquidatable = 5,
    NegativeAmount = 6,
}

#[contracttype]
pub enum DataKey {
    Admin,
    XlmToken,
    Collateral(Address),
    Borrows(Address),
    StableBalance(Address),
}

#[contract]
pub struct LendingProtocol;

// We assume 1 XLM = 1 USD for simplicity.
// Collateral ratio is 150%, meaning you can borrow up to (Collateral * 2) / 3.
const COLLATERAL_RATIO_NUMERATOR: i128 = 2;
const COLLATERAL_RATIO_DENOMINATOR: i128 = 3;

#[contractimpl]
impl LendingProtocol {
    /// Initialize the contract with the admin and the native XLM token address.
    pub fn init(env: Env, admin: Address, xlm_token: Address) -> Result<(), Error> {
        if env.storage().instance().has(&DataKey::Admin) {
            return Err(Error::AlreadyInitialized);
        }
        admin.require_auth();
        env.storage().instance().set(&DataKey::Admin, &admin);
        env.storage().instance().set(&DataKey::XlmToken, &xlm_token);
        Ok(())
    }

    /// Deposit XLM as collateral.
    pub fn deposit(env: Env, user: Address, amount: i128) -> Result<(), Error> {
        user.require_auth();
        if amount <= 0 {
            return Err(Error::NegativeAmount);
        }

        let xlm_token: Address = env.storage().instance().get(&DataKey::XlmToken).ok_or(Error::NotInitialized)?;
        let client = token::Client::new(&env, &xlm_token);
        client.transfer(&user, &env.current_contract_address(), &amount);

        let mut collateral = Self::get_collateral(env.clone(), user.clone());
        collateral += amount;
        env.storage().persistent().set(&DataKey::Collateral(user.clone()), &collateral);

        env.events().publish((symbol_short!("deposit"), user), amount);
        Ok(())
    }

    /// Withdraw XLM collateral. User must maintain a 150% collateral ratio.
    pub fn withdraw(env: Env, user: Address, amount: i128) -> Result<(), Error> {
        user.require_auth();
        if amount <= 0 {
            return Err(Error::NegativeAmount);
        }

        let collateral = Self::get_collateral(env.clone(), user.clone());
        if collateral < amount {
            return Err(Error::InsufficientCollateral);
        }

        let borrows = Self::get_borrows(env.clone(), user.clone());
        let new_collateral = collateral - amount;
        
        // Check collateral ratio: borrows <= new_collateral * 2 / 3
        if borrows > (new_collateral * COLLATERAL_RATIO_NUMERATOR) / COLLATERAL_RATIO_DENOMINATOR {
            return Err(Error::InsufficientCollateral);
        }

        env.storage().persistent().set(&DataKey::Collateral(user.clone()), &new_collateral);

        let xlm_token: Address = env.storage().instance().get(&DataKey::XlmToken).ok_or(Error::NotInitialized)?;
        let client = token::Client::new(&env, &xlm_token);
        client.transfer(&env.current_contract_address(), &user, &amount);

        env.events().publish((symbol_short!("withdraw"), user), amount);
        Ok(())
    }

    /// Borrow stable tokens against deposited XLM.
    pub fn borrow(env: Env, user: Address, amount: i128) -> Result<(), Error> {
        user.require_auth();
        if amount <= 0 {
            return Err(Error::NegativeAmount);
        }

        let collateral = Self::get_collateral(env.clone(), user.clone());
        let mut borrows = Self::get_borrows(env.clone(), user.clone());
        
        borrows += amount;

        // Check collateral ratio: borrows <= collateral * 2 / 3
        if borrows > (collateral * COLLATERAL_RATIO_NUMERATOR) / COLLATERAL_RATIO_DENOMINATOR {
            return Err(Error::InsufficientCollateral);
        }

        env.storage().persistent().set(&DataKey::Borrows(user.clone()), &borrows);

        let mut stable_balance = Self::get_stable_balance(env.clone(), user.clone());
        stable_balance += amount;
        env.storage().persistent().set(&DataKey::StableBalance(user.clone()), &stable_balance);

        env.events().publish((symbol_short!("borrow"), user), amount);
        Ok(())
    }

    /// Repay borrowed stable tokens.
    pub fn repay(env: Env, user: Address, amount: i128) -> Result<(), Error> {
        user.require_auth();
        if amount <= 0 {
            return Err(Error::NegativeAmount);
        }

        let mut stable_balance = Self::get_stable_balance(env.clone(), user.clone());
        if stable_balance < amount {
            return Err(Error::InsufficientBalance);
        }

        let mut borrows = Self::get_borrows(env.clone(), user.clone());
        let repay_amount = if amount > borrows { borrows } else { amount };

        stable_balance -= repay_amount;
        borrows -= repay_amount;

        env.storage().persistent().set(&DataKey::StableBalance(user.clone()), &stable_balance);
        env.storage().persistent().set(&DataKey::Borrows(user.clone()), &borrows);

        env.events().publish((symbol_short!("repay"), user), repay_amount);
        Ok(())
    }

    /// Transfer stable tokens to another user.
    pub fn transfer_stable(env: Env, from: Address, to: Address, amount: i128) -> Result<(), Error> {
        from.require_auth();
        if amount <= 0 {
            return Err(Error::NegativeAmount);
        }

        let mut from_balance = Self::get_stable_balance(env.clone(), from.clone());
        if from_balance < amount {
            return Err(Error::InsufficientBalance);
        }

        let mut to_balance = Self::get_stable_balance(env.clone(), to.clone());

        from_balance -= amount;
        to_balance += amount;

        env.storage().persistent().set(&DataKey::StableBalance(from.clone()), &from_balance);
        env.storage().persistent().set(&DataKey::StableBalance(to.clone()), &to_balance);

        env.events().publish((symbol_short!("transfer"), from, to), amount);
        Ok(())
    }

    /// Liquidate an undercollateralized position. 
    /// Liquidator pays target's borrows and receives target's collateral.
    pub fn liquidate(env: Env, liquidator: Address, target: Address) -> Result<(), Error> {
        liquidator.require_auth();
        
        let collateral = Self::get_collateral(env.clone(), target.clone());
        let borrows = Self::get_borrows(env.clone(), target.clone());

        // Target is liquidatable if borrows > collateral * 2 / 3
        if borrows <= (collateral * COLLATERAL_RATIO_NUMERATOR) / COLLATERAL_RATIO_DENOMINATOR {
            return Err(Error::NotLiquidatable);
        }

        let mut liquidator_balance = Self::get_stable_balance(env.clone(), liquidator.clone());
        if liquidator_balance < borrows {
            return Err(Error::InsufficientBalance);
        }

        // Liquidator pays the borrows
        liquidator_balance -= borrows;
        env.storage().persistent().set(&DataKey::StableBalance(liquidator.clone()), &liquidator_balance);
        
        // Target's debt is cleared
        env.storage().persistent().set(&DataKey::Borrows(target.clone()), &0_i128);
        
        // Target's collateral is transferred to liquidator internally, 
        // wait, we can just transfer it via the XLM token directly to the liquidator to save steps
        env.storage().persistent().set(&DataKey::Collateral(target.clone()), &0_i128);
        
        let xlm_token: Address = env.storage().instance().get(&DataKey::XlmToken).ok_or(Error::NotInitialized)?;
        let client = token::Client::new(&env, &xlm_token);
        client.transfer(&env.current_contract_address(), &liquidator, &collateral);

        env.events().publish((symbol_short!("liquidate"), liquidator, target), borrows);
        Ok(())
    }

    pub fn get_collateral(env: Env, user: Address) -> i128 {
        env.storage().persistent().get(&DataKey::Collateral(user)).unwrap_or(0)
    }

    pub fn get_borrows(env: Env, user: Address) -> i128 {
        env.storage().persistent().get(&DataKey::Borrows(user)).unwrap_or(0)
    }

    pub fn get_stable_balance(env: Env, user: Address) -> i128 {
        env.storage().persistent().get(&DataKey::StableBalance(user)).unwrap_or(0)
    }
}

#[cfg(test)]
mod test {
    use super::*;
    use soroban_sdk::{Env, testutils::Address as _};
    use soroban_sdk::token::Client as TokenClient;
    use soroban_sdk::token::StellarAssetClient as TokenAdminClient;

    fn create_token_contract<'a>(env: &Env, admin: &Address) -> (Address, TokenClient<'a>, TokenAdminClient<'a>) {
        let contract_address = env.register_stellar_asset_contract(admin.clone());
        (
            contract_address.clone(),
            TokenClient::new(env, &contract_address),
            TokenAdminClient::new(env, &contract_address),
        )
    }

    #[test]
    fn test_deposit_and_borrow() {
        let env = Env::default();
        env.mock_all_auths();

        let admin = Address::generate(&env);
        let user = Address::generate(&env);
        let (xlm_address, xlm_client, xlm_admin) = create_token_contract(&env, &admin);

        let contract_id = env.register_contract(None, LendingProtocol);
        let client = LendingProtocolClient::new(&env, &contract_id);

        client.init(&admin, &xlm_address);

        // Mint XLM to user
        xlm_admin.mint(&user, &1000);

        // Deposit 150 XLM
        client.deposit(&user, &150);
        assert_eq!(client.get_collateral(&user), 150);
        assert_eq!(xlm_client.balance(&user), 850);
        assert_eq!(xlm_client.balance(&contract_id), 150);

        // Borrow 100 Stable (150 * 2 / 3 = 100)
        client.borrow(&user, &100);
        assert_eq!(client.get_borrows(&user), 100);
        assert_eq!(client.get_stable_balance(&user), 100);
    }

    #[test]
    #[should_panic(expected = "HostError: Error(Contract, #3)")]
    fn test_borrow_over_limit() {
        let env = Env::default();
        env.mock_all_auths();

        let admin = Address::generate(&env);
        let user = Address::generate(&env);
        let (xlm_address, _xlm_client, xlm_admin) = create_token_contract(&env, &admin);

        let contract_id = env.register_contract(None, LendingProtocol);
        let client = LendingProtocolClient::new(&env, &contract_id);

        client.init(&admin, &xlm_address);
        xlm_admin.mint(&user, &1000);

        client.deposit(&user, &150);
        
        // 150 XLM collateral -> max 100 borrow. Try 101.
        client.borrow(&user, &101);
    }
}
