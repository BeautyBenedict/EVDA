const MESSAGES: Record<string, string> = {
  NotAgentIdHolder: "This wallet doesn't hold an Agent ID. Claim one in the Binance app under Wallet, then the Agent ID banner.",
  QuestNotFound: "That quest doesn't exist.",
  NotCreator: "Only the person who posted this quest can do that.",
  DeadlinePassed: "Submissions for this quest have closed.",
  DeadlineNotPassed: "The deadline hasn't passed yet.",
  ReviewWindowOpen: "The creator still has time to review. Settling opens 7 days after the deadline.",
  CreatorCannotSubmit: "You posted this quest, so you can't submit to it.",
  AlreadySubmitted: "You've already submitted to this quest.",
  NotPending: "That submission isn't waiting for review.",
  NoSlotsLeft: "All reward slots are already filled.",
  BadParams: "Some of the details aren't valid. Check the form and try again.",
  BadFunding: "The amount sent doesn't match the reward total.",
  TransferFailed: "The payment couldn't be sent to that wallet.",
  NothingToRefund: "There's nothing to refund. Pending submissions still hold the remaining slots.",
  Reentrancy: "Transaction blocked by a safety check.",
};

export function friendlyError(e: unknown): string {
  const anyE = e as { shortMessage?: string; message?: string; details?: string };
  const text = `${anyE?.shortMessage ?? ""} ${anyE?.message ?? ""} ${anyE?.details ?? ""}`;
  for (const [name, msg] of Object.entries(MESSAGES)) {
    if (text.includes(name)) return msg;
  }
  if (/user rejected|denied|rejected the request/i.test(text)) return "You declined the request in your wallet. Nothing was sent.";
  if (/insufficient funds/i.test(text)) return "Not enough BNB in this wallet to cover the amount and gas.";
  return anyE?.shortMessage || "Something went wrong. Nothing was sent. Try again.";
}
