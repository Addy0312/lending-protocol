import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Stellar Lending Protocol",
  description: "A decentralized lending protocol on Stellar Testnet",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="bg-[#050505] min-h-screen text-white font-sans antialiased selection:bg-blue-500/30">
        {children}
      </body>
    </html>
  );
}
