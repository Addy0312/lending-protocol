import WalletConnect from "../components/WalletConnect";
import MainFeature from "../components/MainFeature";

export default function Home() {
  return (
    <main className="min-h-screen flex flex-col relative overflow-hidden">
      {/* Background decoration */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1000px] h-[500px] bg-blue-900/20 blur-[120px] rounded-full pointer-events-none -z-10"></div>
      
      <nav className="border-b border-neutral-900 bg-black/50 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-6xl mx-auto flex justify-between items-center px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center shadow-lg shadow-blue-500/20">
              <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <h1 className="text-xl font-bold tracking-tight">
              Stellar<span className="text-blue-500">Lend</span>
            </h1>
          </div>
          <WalletConnect />
        </div>
      </nav>

      <div className="flex-1 max-w-6xl mx-auto w-full px-6 py-16 flex flex-col items-center">
        <div className="text-center mb-16 max-w-3xl">
          <h2 className="text-5xl md:text-6xl font-extrabold mb-6 tracking-tight bg-gradient-to-br from-white to-neutral-400 bg-clip-text text-transparent">
            Unlock Liquidity on <br />
            <span className="text-blue-500">Stellar Testnet</span>
          </h2>
          <p className="text-neutral-400 text-lg md:text-xl leading-relaxed">
            Deposit native XLM as collateral to borrow synthetic STBL tokens instantly. 
            Maintain a healthy 150% collateral ratio or face liquidation in our completely decentralized smart contract.
          </p>
        </div>
        
        <div className="w-full">
          <MainFeature />
        </div>
      </div>
    </main>
  );
}
