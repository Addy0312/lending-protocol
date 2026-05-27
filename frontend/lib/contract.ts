import * as StellarSdk from "@stellar/stellar-sdk";
import { getNetworkConfig, signAndSubmitTransaction, getFreighterPublicKey } from "./stellar";

const { rpcUrl, networkPassphrase } = getNetworkConfig();
const rpc = new StellarSdk.rpc.Server(rpcUrl);
const CONTRACT_ID = process.env.NEXT_PUBLIC_CONTRACT_ID || "";

async function buildAndSimulateTx(
  method: string,
  args: StellarSdk.xdr.ScVal[],
  publicKey: string
) {
  if (!CONTRACT_ID) throw new Error("Contract ID not set in environment");

  const account = await rpc.getAccount(publicKey);
  const sourceAccount = new StellarSdk.Account(publicKey, account.sequenceNumber());

  const contract = new StellarSdk.Contract(CONTRACT_ID);
  const operation = contract.call(method, ...args);

  const tx = new StellarSdk.TransactionBuilder(sourceAccount, {
    fee: "10000",
    networkPassphrase,
  })
    .addOperation(operation)
    .setTimeout(30)
    .build();

  const simulation = await rpc.simulateTransaction(tx);
  return { tx, simulation };
}

async function executeWriteCall(method: string, args: StellarSdk.xdr.ScVal[]) {
  const publicKey = await getFreighterPublicKey();
  const { tx, simulation } = await buildAndSimulateTx(method, args, publicKey);

  if (StellarSdk.rpc.Api.isSimulationError(simulation)) {
    throw new Error(`Transaction simulation failed: ${simulation.error}`);
  }

  // Assemble the transaction with the simulation data (auths, resources, fee)
  const assembledTx = StellarSdk.rpc.assembleTransaction(tx, simulation);
  
  return await signAndSubmitTransaction(assembledTx.build().toXDR());
}

async function executeReadCall(method: string, args: StellarSdk.xdr.ScVal[]) {
  // Use a dummy account for simulation if no user is connected
  let publicKey;
  try {
    publicKey = await getFreighterPublicKey();
  } catch {
    publicKey = "GA2HGBJIJKI6O4XEM7CZWY5PS6GKSXL6D34ERAJYQSPYA6X6AI7NJWUI";
  }
  
  const { simulation } = await buildAndSimulateTx(method, args, publicKey);
  
  if (StellarSdk.rpc.Api.isSimulationError(simulation)) {
    throw new Error(`Transaction simulation failed: ${simulation.error}`);
  }

  const result = simulation.result?.retval;
  if (!result) return null;
  return result;
}

export async function deposit(amount: number) {
  const publicKey = await getFreighterPublicKey();
  const args = [
    StellarSdk.nativeToScVal(publicKey, { type: "address" }),
    StellarSdk.nativeToScVal(BigInt(amount), { type: "i128" }),
  ];
  return executeWriteCall("deposit", args);
}

export async function withdraw(amount: number) {
  const publicKey = await getFreighterPublicKey();
  const args = [
    StellarSdk.nativeToScVal(publicKey, { type: "address" }),
    StellarSdk.nativeToScVal(BigInt(amount), { type: "i128" }),
  ];
  return executeWriteCall("withdraw", args);
}

export async function borrow(amount: number) {
  const publicKey = await getFreighterPublicKey();
  const args = [
    StellarSdk.nativeToScVal(publicKey, { type: "address" }),
    StellarSdk.nativeToScVal(BigInt(amount), { type: "i128" }),
  ];
  return executeWriteCall("borrow", args);
}

export async function repay(amount: number) {
  const publicKey = await getFreighterPublicKey();
  const args = [
    StellarSdk.nativeToScVal(publicKey, { type: "address" }),
    StellarSdk.nativeToScVal(BigInt(amount), { type: "i128" }),
  ];
  return executeWriteCall("repay", args);
}

export async function liquidate(target: string) {
  const publicKey = await getFreighterPublicKey();
  const args = [
    StellarSdk.nativeToScVal(publicKey, { type: "address" }),
    StellarSdk.nativeToScVal(target, { type: "address" }),
  ];
  return executeWriteCall("liquidate", args);
}

export async function getCollateral(user: string): Promise<number> {
  const args = [StellarSdk.nativeToScVal(user, { type: "address" })];
  const val = await executeReadCall("get_collateral", args);
  if (!val) return 0;
  return Number(StellarSdk.scValToNative(val));
}

export async function getBorrows(user: string): Promise<number> {
  const args = [StellarSdk.nativeToScVal(user, { type: "address" })];
  const val = await executeReadCall("get_borrows", args);
  if (!val) return 0;
  return Number(StellarSdk.scValToNative(val));
}

export async function getStableBalance(user: string): Promise<number> {
  const args = [StellarSdk.nativeToScVal(user, { type: "address" })];
  const val = await executeReadCall("get_stable_balance", args);
  if (!val) return 0;
  return Number(StellarSdk.scValToNative(val));
}
