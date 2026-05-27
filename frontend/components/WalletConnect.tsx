"use client";

import { useState, useEffect } from "react";
import { getFreighterPublicKey, fundWithFriendbot } from "../lib/stellar";

export default function WalletConnect() {
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [funding, setFunding] = useState(false);

  useEffect(() => {
    // Check if already connected on load
    getFreighterPublicKey()
      .then(setPublicKey)
      .catch(() => setPublicKey(null));
  }, []);

  const handleConnect = async () => {
    try {
      setLoading(true);
      setError(null);
      const key = await getFreighterPublicKey();
      setPublicKey(key);
    } catch (err: any) {
      setError(err.message || "Failed to connect to Freighter");
    } finally {
      setLoading(false);
    }
  };

  const handleFund = async () => {
    if (!publicKey) return;
    try {
      setFunding(true);
      setError(null);
      await fundWithFriendbot(publicKey);
      alert("Funded successfully! Wait a few seconds for the network to process.");
    } catch (err: any) {
      setError(err.message || "Failed to fund account");
    } finally {
      setFunding(false);
    }
  };

  const truncateKey = (key: string) =>
    `${key.substring(0, 4)}...${key.substring(key.length - 4)}`;

  return (
    <div className="flex flex-col items-end gap-2">
      {publicKey ? (
        <div className="flex gap-4 items-center">
          <span className="text-sm font-mono bg-neutral-800 px-3 py-1.5 rounded text-neutral-300">
            {truncateKey(publicKey)}
          </span>
          <button
            onClick={handleFund}
            disabled={funding}
            className="bg-blue-600/20 text-blue-400 hover:bg-blue-600 hover:text-white px-4 py-1.5 rounded text-sm disabled:opacity-50 transition-all font-medium border border-blue-600/30"
          >
            {funding ? "Funding..." : "Get Testnet XLM"}
          </button>
        </div>
      ) : (
        <button
          onClick={handleConnect}
          disabled={loading}
          className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2 rounded font-medium disabled:opacity-50 transition-colors"
        >
          {loading ? "Connecting..." : "Connect Wallet"}
        </button>
      )}
      {error && <p className="text-red-500 text-xs absolute top-16">{error}</p>}
    </div>
  );
}
