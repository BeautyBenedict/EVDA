"use client";

import { useCallback, useState } from "react";
import { friendlyError } from "./errors";

/** Tracks one wallet action: busy, success message, or a plain-language error. */
export function useTx() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [done, setDone] = useState<string>();

  const run = useCallback(async (fn: () => Promise<unknown>, okMessage: string) => {
    setBusy(true);
    setError(undefined);
    setDone(undefined);
    try {
      await fn();
      setDone(okMessage);
      return true;
    } catch (e) {
      setError(friendlyError(e));
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  const reset = useCallback(() => {
    setError(undefined);
    setDone(undefined);
  }, []);

  return { busy, error, done, run, reset };
}
