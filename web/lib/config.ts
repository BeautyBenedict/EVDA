import { bsc } from "viem/chains";

export const CHAIN = bsc;
export const AGENT_ID_ADDRESS = "0x60b9262456de011f7d15a54cdd8c48baaa8b022f" as const;
export const EVDA_ADDRESS = (process.env.NEXT_PUBLIC_EVDA_ADDRESS || "") as `0x${string}` | "";
export const RPC_URL = process.env.NEXT_PUBLIC_BSC_RPC_URL || "https://bsc-dataseed.binance.org";
/** True until a contract address is configured. The UI then shows labelled sample data. */
export const PREVIEW = !EVDA_ADDRESS;
export const REVIEW_WINDOW_SECONDS = 7 * 24 * 60 * 60;
export const MAX_METADATA_LENGTH = 1024;
export const MAX_PROOF_LENGTH = 256;
export const REPO_URL = "https://github.com/BeautyBenedict/evda";
export const ZERO = "0x0000000000000000000000000000000000000000" as const;
