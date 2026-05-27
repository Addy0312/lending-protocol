import {
  isConnected,
  isAllowed,
  setAllowed,
  getAddress,
  signTransaction,
} from "@stellar/freighter-api";
import * as StellarSdk from "@stellar/stellar-sdk";

export function getNetworkConfig() {
  return {
    rpcUrl: process.env.NEXT_PUBLIC_RPC_URL || "https://soroban-testnet.stellar.org",
    networkPassphrase: process.env.NEXT_PUBLIC_NETWORK_PASSPHRASE || "Test SDF Network ; September 2015",
    horizonUrl: process.env.NEXT_PUBLIC_HORIZON_URL || "https://horizon-testnet.stellar.org",
  };
}

export async function getFreighterPublicKey(): Promise<string> {
  const { isConnected: connected } = await isConnected();
  if (!connected) {
    throw new Error("Freighter not connected or not installed.");
  }
  
  const { isAllowed: allowed } = await isAllowed();
  if (!allowed) {
    const { isAllowed: nowAllowed, error } = await setAllowed();
    if (!nowAllowed) {
      throw new Error(error ? error.toString() : "Freighter access denied by user.");
    }
  }

  const { address, error } = await getAddress();
  if (error || !address) {
    throw new Error(error ? error.toString() : "Address not found");
  }
  return address;
}

export async function signAndSubmitTransaction(xdr: string): Promise<string> {
  const { rpcUrl, networkPassphrase } = getNetworkConfig();
  
  // Sign the transaction with Freighter
  const { signedTxXdr, error } = await signTransaction(xdr, {
    networkPassphrase,
  });

  if (error || !signedTxXdr) {
    throw new Error(error ? error.toString() : "Transaction signing failed");
  }

  // Submit via Soroban RPC
  const rpc = new StellarSdk.rpc.Server(rpcUrl);
  const transaction = StellarSdk.TransactionBuilder.fromXDR(signedTxXdr, networkPassphrase);
  
  // Send the transaction
  const response = await rpc.sendTransaction(transaction as StellarSdk.Transaction);
  
  if (response.status === "ERROR") {
    const errorResult = (response as any).errorResult;
    throw new Error(`Transaction failed: ${errorResult ? errorResult.toXDR("base64") : response.hash}`);
  }

  // Wait for the transaction to be processed
  const hash = response.hash;
  let statusResponse = await rpc.getTransaction(hash);
  while (statusResponse.status === "NOT_FOUND") {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    statusResponse = await rpc.getTransaction(hash);
  }

  if (statusResponse.status === "FAILED") {
    throw new Error(`Transaction failed on chain.`);
  }

  return hash;
}

export async function fundWithFriendbot(publicKey: string): Promise<void> {
  const response = await fetch(`https://friendbot.stellar.org/?addr=${encodeURIComponent(publicKey)}`);
  if (!response.ok) {
    let errorMsg = "Failed to fund account with Friendbot";
    try {
      const data = await response.json();
      errorMsg = data.detail || errorMsg;
    } catch(e) {}
    throw new Error(errorMsg);
  }
}
