import Link from "next/link";
import { PREVIEW, REPO_URL, EVDA_ADDRESS } from "../lib/config";

export function PreviewNotice() {
  if (!PREVIEW) return null;
  return (
    <div className="notice">
      <div className="wrap notice-inner">
        <span className="sample-tag">SAMPLE DATA</span>
        <span>
          The quests here are samples so you can see how EVDA works. The contract isn&rsquo;t deployed yet, so nothing on this page is on-chain.
        </span>
      </div>
    </div>
  );
}

export function Footer() {
  return (
    <footer className="footer">
      <div className="wrap footer-grid">
        <div style={{ maxWidth: "46ch" }}>
          <strong style={{ color: "#fff" }}>EVDA</strong> is open source under the MIT license. Rewards pay for completed work. Nothing here is investment advice or a promise of returns.
        </div>
        <div style={{ display: "grid", gap: 6 }}>
          <a href={REPO_URL}>Source code on GitHub</a>
          <a href={`${REPO_URL}/blob/main/SECURITY.md`}>Owner permissions: none</a>
          {EVDA_ADDRESS ? <a href={`https://bscscan.com/address/${EVDA_ADDRESS}#code`}>Verified contract on BscScan</a> : <span>Contract: pending deployment</span>}
          <Link href="/quests">Browse quests</Link>
        </div>
      </div>
    </footer>
  );
}
