import type { QuestMeta } from "./types";

/** Quest details are stored on-chain as a compact inline JSON data URI (max 1024 chars). */
export function encodeMeta(m: QuestMeta): string {
  const json = JSON.stringify({
    t: m.title,
    d: m.description,
    ...(m.link ? { l: m.link } : {}),
    ...(m.proofHint ? { p: m.proofHint } : {}),
  });
  const bytes = new TextEncoder().encode(json);
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return `data:application/json;base64,${btoa(bin)}`;
}

export function decodeMeta(uri: string): QuestMeta {
  const prefix = "data:application/json;base64,";
  try {
    if (uri.startsWith(prefix)) {
      const bin = atob(uri.slice(prefix.length));
      const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
      const o = JSON.parse(new TextDecoder().decode(bytes));
      return {
        title: String(o.t || "Untitled quest").slice(0, 120),
        description: String(o.d || ""),
        link: o.l ? String(o.l) : undefined,
        proofHint: o.p ? String(o.p) : undefined,
      };
    }
  } catch {
    /* fall through */
  }
  return { title: "Quest details", description: "", link: /^(https?|ipfs):\/\//.test(uri) ? uri : undefined };
}

/** Only http(s) links are ever rendered as clickable. */
export function safeHref(u?: string) {
  if (!u) return undefined;
  return /^https?:\/\//i.test(u) ? u : undefined;
}
