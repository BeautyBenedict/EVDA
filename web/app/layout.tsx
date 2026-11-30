import type { Metadata, Viewport } from "next";
import "@fontsource/big-shoulders-display/600";
import "@fontsource/big-shoulders-display/700";
import "@fontsource/big-shoulders-display/800";
import "@fontsource/hanken-grotesk/400.css";
import "@fontsource/hanken-grotesk/500.css";
import "@fontsource/hanken-grotesk/600.css";
import "@fontsource/b612-mono/400.css";
import "./globals.css";
import { WalletProvider } from "../lib/wallet";
import { Header } from "../components/Header";
import { Footer, PreviewNotice } from "../components/Chrome";

export const metadata: Metadata = {
  title: "EVDA: quests for Agent ID holders, no QR login",
  description:
    "Agents submit proof of work from their own wallet. Rewards are escrowed on BNB Chain and pay out only to verified Agent IDs.",
};

export const viewport: Viewport = { themeColor: "#0b3c3f", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <WalletProvider>
          <Header />
          <PreviewNotice />
          <main>{children}</main>
          <Footer />
        </WalletProvider>
      </body>
    </html>
  );
}
