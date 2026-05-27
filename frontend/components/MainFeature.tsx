"use client";

import { useState, useEffect } from "react";
import {
  deposit,
  withdraw,
  borrow,
  repay,
  liquidate,
  getCollateral,
  getBorrows,
  getStableBalance,
} from "../lib/contract";
import { getFreighterPublicKey } from "../lib/stellar";

export default function MainFeature() {
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [collateral, setCollateral] = useState<number>(0);
  const [borrows, setBorrows] = useState<number>(0);
  const [stableBalance, setStableBalance] = useState<number>(0);
  
  const [amount, setAmount] = useState<string>("");
  const [target, setTarget] = useState<string>("");
  
  const [loadingAction, setLoadingAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const STROOPS_IN_XLM = 10000000;

  useEffect(() => {
    checkConnection();
  }, []);

  const checkConnection = async () => {
    try {
      const key = await getFreighterPublicKey();
      setPublicKey(key);
      await refreshBalances(key);
    } catch {
      setPublicKey(null);
    }
  };

  const refreshBalances = async (key: string) => {
    try {
      const [col, bor, bal] = await Promise.all([
        getCollateral(key),
        getBorrows(key),
        getStableBalance(key),
      ]);
      setCollateral(col);
      setBorrows(bor);
      setStableBalance(bal);
    } catch (err) {
      console.error("Error fetching balances", err);
    }
  };

  const executeAction = async (actionName: string, actionFn: () => Promise<any>) => {
    setLoadingAction(actionName);
    setError(null);
    try {
      await actionFn();
      if (publicKey) await refreshBalances(publicKey);
      setAmount("");
      setTarget("");
    } catch (err: any) {
      setError(err.message || `Failed to ${actionName}`);
    } finally {
      setLoadingAction(null);
    }
  };

  const handleDeposit = () =>
    executeAction("deposit", () => deposit(Number(amount) * STROOPS_IN_XLM));
  const handleWithdraw = () =>
    executeAction("withdraw", () => withdraw(Number(amount) * STROOPS_IN_XLM));
  const handleBorrow = () =>
    executeAction("borrow", () => borrow(Number(amount) * STROOPS_IN_XLM));
  const handleRepay = () =>
    executeAction("repay", () => repay(Number(amount) * STROOPS_IN_XLM));
  const handleLiquidate = () =>
    executeAction("liquidate", () => liquidate(target));

  if (!publicKey) {
    return (
      <div className="text-center py-24 px-4 border border-neutral-800 rounded-2xl bg-neutral-900/50 backdrop-blur-sm max-w-2xl mx-auto shadow-2xl">
        <svg className="w-16 h-16 mx-auto text-neutral-600 mb-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
        </svg>
        <p className="text-xl text-neutral-300 font-medium">Connect your Freighter wallet to begin.</p>
        <p className="text-neutral-500 mt-2">You will need Testnet XLM to interact with the protocol.</p>
        <button 
          onClick={checkConnection}
          className="mt-6 text-blue-500 hover:text-blue-400 font-medium transition-colors"
        >
          Refresh Connection
        </button>
      </div>
    );
  }

  const safeDiv = (n: number, d: number) => d === 0 ? 0 : n / d;
  const ratio = safeDiv(collateral, borrows) * 100;

  return (
    <div className="max-w-2xl mx-auto p-8 bg-neutral-900 rounded-2xl border border-neutral-800 shadow-2xl relative overflow-hidden">
      <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-500 to-purple-600"></div>
      
      <div className="flex justify-between items-center mb-8">
        <h2 className="text-2xl font-bold text-white">Your Position</h2>
        <button onClick={() => refreshBalances(publicKey)} className="text-neutral-400 hover:text-white transition-colors" title="Refresh Balances">
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
        </button>
      </div>
      
      <div className="grid grid-cols-3 gap-4 mb-10">
        <div className="bg-black/50 p-5 rounded-xl border border-neutral-800 flex flex-col items-center justify-center">
          <p className="text-neutral-400 text-sm mb-1">Collateral</p>
          <p className="text-2xl font-bold text-white">{(collateral / STROOPS_IN_XLM).toFixed(2)}</p>
          <p className="text-xs text-neutral-500 mt-1">XLM</p>
        </div>
        <div className="bg-black/50 p-5 rounded-xl border border-neutral-800 flex flex-col items-center justify-center relative">
          {borrows > 0 && ratio < 150 && (
             <div className="absolute -top-2 -right-2 w-4 h-4 bg-red-500 rounded-full animate-pulse shadow-[0_0_10px_rgba(239,68,68,0.7)]" title="Danger: Low collateral ratio"></div>
          )}
          <p className="text-neutral-400 text-sm mb-1">Borrowed</p>
          <p className="text-2xl font-bold text-white">{(borrows / STROOPS_IN_XLM).toFixed(2)}</p>
          <p className="text-xs text-neutral-500 mt-1">STBL</p>
        </div>
        <div className="bg-black/50 p-5 rounded-xl border border-neutral-800 flex flex-col items-center justify-center">
          <p className="text-neutral-400 text-sm mb-1">Wallet STBL</p>
          <p className="text-2xl font-bold text-white">{(stableBalance / STROOPS_IN_XLM).toFixed(2)}</p>
          <p className="text-xs text-neutral-500 mt-1">STBL</p>
        </div>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/50 text-red-400 p-4 rounded-lg mb-8 text-sm flex items-start gap-3">
          <svg className="w-5 h-5 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <p>{error}</p>
        </div>
      )}

      <div className="space-y-8">
        <div>
          <label className="block text-sm font-medium text-neutral-300 mb-2">Interact with Protocol</label>
          <div className="relative">
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className="w-full bg-black border border-neutral-800 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all mb-4 text-lg"
            />
          </div>
          
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={handleDeposit}
              disabled={!!loadingAction || !amount}
              className="bg-blue-600/10 text-blue-400 border border-blue-600/30 hover:bg-blue-600 hover:text-white py-3 rounded-lg disabled:opacity-40 transition-all font-medium flex justify-center items-center gap-2"
            >
              {loadingAction === "deposit" && <Spinner />} Deposit XLM
            </button>
            <button
              onClick={handleWithdraw}
              disabled={!!loadingAction || !amount}
              className="bg-neutral-800 text-neutral-300 border border-neutral-700 hover:bg-neutral-700 py-3 rounded-lg disabled:opacity-40 transition-all font-medium flex justify-center items-center gap-2"
            >
              {loadingAction === "withdraw" && <Spinner />} Withdraw XLM
            </button>
            <button
              onClick={handleBorrow}
              disabled={!!loadingAction || !amount}
              className="bg-green-600/10 text-green-400 border border-green-600/30 hover:bg-green-600 hover:text-white py-3 rounded-lg disabled:opacity-40 transition-all font-medium flex justify-center items-center gap-2"
            >
              {loadingAction === "borrow" && <Spinner />} Borrow STBL
            </button>
            <button
              onClick={handleRepay}
              disabled={!!loadingAction || !amount}
              className="bg-purple-600/10 text-purple-400 border border-purple-600/30 hover:bg-purple-600 hover:text-white py-3 rounded-lg disabled:opacity-40 transition-all font-medium flex justify-center items-center gap-2"
            >
              {loadingAction === "repay" && <Spinner />} Repay STBL
            </button>
          </div>
        </div>

        <div className="pt-8 border-t border-neutral-800/80">
          <h3 className="text-sm font-medium text-red-400 mb-3 flex items-center gap-2">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            Danger Zone
          </h3>
          <p className="text-xs text-neutral-500 mb-4">Liquidate positions with collateral ratio below 150%. You pay their debt and receive their collateral.</p>
          <div className="flex gap-3">
            <input
              type="text"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              placeholder="Target Address (G...)"
              className="flex-1 bg-black border border-neutral-800 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-red-500 transition-all text-sm"
            />
            <button
              onClick={handleLiquidate}
              disabled={!!loadingAction || !target}
              className="bg-red-900/40 text-red-400 border border-red-900/50 hover:bg-red-600 hover:text-white hover:border-red-600 px-6 py-2 rounded-lg disabled:opacity-40 transition-all font-medium text-sm flex items-center gap-2"
            >
              {loadingAction === "liquidate" && <Spinner />} Liquidate
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Spinner() {
  return (
    <svg className="animate-spin h-4 w-4 text-current" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
    </svg>
  );
}
