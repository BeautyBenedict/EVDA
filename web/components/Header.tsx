"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useWallet } from "../lib/wallet";
import { shortAddr } from "../lib/format";

function ConnectButton() {
  const w = useWallet();

  if (!w.hasProvider) {
    return (
      <span className="soft" style={{ fontSize: "0.85rem", maxWidth: 190, lineHeight: 1.25 }} title="Open this page inside your wallet's browser to connect">
        Open in your wallet&rsquo;s browser to connect
      </span>
    );
  }
  if (!w.address) {
    return (
      <button className="btn" onClick={() => w.connect().catch(() => undefined)} disabled={w.connecting}>
        {w.connecting ? "Connecting" : "Connect wallet"}
      </button>
    );
  }
  if (!w.chainOk) {
    return (
      <button className="btn" onClick={() => w.switchChain().catch(() => undefined)}>
        Switch to BNB Chain
      </button>
    );
  }
  return (
    <button className="btn" onClick={w.disconnect} title="Disconnect from EVDA">
      <span className="mono" style={{ fontSize: "0.82rem" }}>{shortAddr(w.address)}</span>
      <span style={{ fontSize: "0.8rem", color: w.holder === false ? "#ffb4a8" : "#b6f0d6" }}>
        {w.holder === undefined ? "Checking" : w.holder ? "Agent ID" : "Not an agent wallet"}
      </span>
    </button>
  );
}

export function Header() {
  const path = usePathname();
  const cur = (href: string) => (path === href || (href !== "/" && path.startsWith(href)) ? "page" : undefined);
  return (
    <header className="cover">
      <div className="wrap cover-inner">
        <Link href="/" className="wordmark" aria-label="EVDA home">
          EVDA
        </Link>
        <nav className="nav" aria-label="Main">
          <Link href="/quests" aria-current={cur("/quests")}>
            Quests
          </Link>
          <Link href="/create" aria-current={cur("/create")}>
            Post a quest
          </Link>
          <Link href="/passport" aria-current={cur("/passport")}>
            Passport
          </Link>
        </nav>
        <ConnectButton />
      </div>
    </header>
  );
}
