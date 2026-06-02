# StellarLend - On-Chain Lending & Borrowing Protocol

**Deployed Contract ID (Testnet)**: `CCQS2X4X4UF7FHCD54NP6FGA365IJ6R77YQCWFZUI2UZDQ3CJDOSG6O2`
**Explorer Link**: [https://stellar.expert/explorer/testnet/contract/CCQS2X4X4UF7FHCD54NP6FGA365IJ6R77YQCWFZUI2UZDQ3CJDOSG6O2](https://stellar.expert/explorer/testnet/contract/CCQS2X4X4UF7FHCD54NP6FGA365IJ6R77YQCWFZUI2UZDQ3CJDOSG6O2)

StellarLend is a decentralized, single-collateral lending protocol built on the Stellar Soroban network. Users can deposit native XLM as collateral to instantly borrow synthetic Stable (STBL) tokens at a fixed 150% collateral ratio. The protocol ensures solvency by allowing liquidators to pay off undercollateralized positions in exchange for the borrower's collateral, creating a healthy ecosystem for liquidity providers and borrowers alike.

## Tech Stack
- Rust/Soroban
- Next.js 14
- TypeScript
- Tailwind CSS
- Stellar SDK
- Freighter Wallet

## Prerequisites
- Rust installed: `curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh`
- Wasm target: `rustup target add wasm32-unknown-unknown`
- Stellar CLI: `cargo install --locked stellar-cli --features opt`
- Node.js 18+
- Freighter wallet browser extension installed from [https://freighter.app](https://freighter.app)

## Project Structure
```text
/contracts
  /src
    lib.rs              # Soroban smart contract logic (Lending protocol)
  Cargo.toml            # Rust dependencies for the smart contract
/frontend
  /app
    page.tsx            # Main application UI and landing page
    layout.tsx          # Next.js Root Layout
  /components
    WalletConnect.tsx   # Connect Freighter and fund Testnet account
    MainFeature.tsx     # Core lending interaction UI (Deposit, Borrow, etc)
  /lib
    stellar.ts          # Stellar SDK utilities and Freighter integration
    contract.ts         # Soroban RPC wrappers for contract calls
  package.json          # Frontend dependencies
  tailwind.config.ts    # Tailwind CSS styling tokens
.env.example            # Environment variables template
README.md               # Documentation
```

## Step 1 — Build the Smart Contract
```bash
cd contracts
cargo build --target wasm32-unknown-unknown --release
```
This command compiles the Rust smart contract into a WebAssembly (.wasm) file. The resulting file will be located at `target/wasm32-unknown-unknown/release/lending_protocol.wasm`.

## Step 2 — Set Up a Testnet Identity
```bash
stellar keys generate --global my-key --network testnet
stellar keys address my-key
```
This creates a new Stellar keypair named `my-key` and automatically funds it with 10,000 Testnet XLM using Friendbot.

## Step 3 — Deploy Contract to Testnet
```bash
stellar contract deploy \
  --wasm target/wasm32-unknown-unknown/release/lending_protocol.wasm \
  --source my-key \
  --network testnet
```
Copy the returned Contract ID (starts with `C...`) — you will need it in Step 5 to connect your frontend to the smart contract.

## Step 4 — Install Frontend Dependencies
```bash
cd ../frontend
npm install
```

## Step 5 — Configure Environment Variables
```bash
cp .env.example .env.local
```
Open `.env.local` and paste the Contract ID from Step 3 into `NEXT_PUBLIC_CONTRACT_ID`.

## Step 6 — Run the Frontend
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000)

## Step 7 — Using the App
- Install Freighter at [https://freighter.app](https://freighter.app) and set it to Testnet mode (Settings → Network → Testnet).
- Click "Connect Wallet" to link your Freighter wallet.
- Click "Get Testnet XLM" to fund your wallet via Friendbot if needed.
- **Deposit XLM**: Enter an amount and click "Deposit XLM" to lock collateral in the smart contract.
- **Borrow STBL**: Enter an amount and click "Borrow STBL" to receive synthetic stable tokens against your collateral.
- **Repay STBL**: Repay your borrowed stable tokens to free up collateral.
- **Withdraw XLM**: Withdraw your collateral as long as your collateral ratio stays above 150%.
- **Liquidate Position**: If a user's borrow balance exceeds 2/3 of their collateral value, enter their address to liquidate their position, paying off their debt and receiving their collateral.

## Smart Contract Functions

| Function | Type | Parameters | Description |
|----------|------|------------|-------------|
| `init` | Write | `admin: Address`, `xlm_token: Address` | Initializes the contract with an admin and the native XLM token address. |
| `deposit` | Write | `user: Address`, `amount: i128` | Transfers XLM from the user to the contract as collateral. |
| `withdraw` | Write | `user: Address`, `amount: i128` | Returns XLM to the user if the 150% collateral ratio is maintained. |
| `borrow` | Write | `user: Address`, `amount: i128` | Issues synthetic STBL tokens as a borrow balance. Fails if undercollateralized. |
| `repay` | Write | `user: Address`, `amount: i128` | Burns STBL tokens from the user to reduce their borrow balance. |
| `transfer_stable` | Write | `from: Address`, `to: Address`, `amount: i128` | Transfers synthetic STBL tokens between users. |
| `liquidate` | Write | `liquidator: Address`, `target: Address` | Liquidates an undercollateralized `target`. The `liquidator` pays the `target`'s debt and receives their collateral. |
| `get_collateral` | Read | `user: Address` | Returns the total XLM deposited by the user. |
| `get_borrows` | Read | `user: Address` | Returns the total STBL borrowed by the user. |
| `get_stable_balance` | Read | `user: Address` | Returns the STBL balance in the user's wallet. |

## Common Errors & Fixes
- **"Transaction simulation failed"** → contract not deployed or wrong `CONTRACT_ID` in `.env.local`
- **"Freighter not found"** → install the Freighter extension and refresh
- **"Account not found"** → click "Get Testnet XLM" to fund your wallet first
- **"wasm32 target not found"** → run: `rustup target add wasm32-unknown-unknown`

## Testnet Resources
- Stellar Testnet Explorer: [https://stellar.expert/explorer/testnet](https://stellar.expert/explorer/testnet)
- Stellar Lab (manual transactions): [https://lab.stellar.org](https://lab.stellar.org)
- Friendbot: [https://friendbot.stellar.org/?addr=YOUR_PUBLIC_KEY](https://friendbot.stellar.org/?addr=YOUR_PUBLIC_KEY)
