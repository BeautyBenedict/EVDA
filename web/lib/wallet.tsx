"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { createWalletClient, custom, numberToHex, type Address, type Hash } from "viem";
import { CHAIN, EVDA_ADDRESS } from "./config";
import { evdaAbi } from "./abi";
import { checkHolder, publicClient } from "./chain";

type Eip1193 = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  request: (a: { method: string; params?: unknown[] }) => Promise<any>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  on?: (e: string, cb: (...a: any[]) => void) => void;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  removeListener?: (e: string, cb: (...a: any[]) => void) => void;
};

declare global {
  interface Window {
    ethereum?: Eip1193;
  }
}

type WalletState = {
  address?: Address;
  chainOk: boolean;
  holder?: boolean;
  hasProvider: boolean;
  connecting: boolean;
  connect: () => Promise<void>;
  disconnect: () => void;
  switchChain: () => Promise<void>;
  write: (functionName: string, args: unknown[], value?: bigint) => Promise<Hash>;
};

const Ctx = createContext<WalletState | null>(null);
const FLAG = "evda:connected";

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const [address, setAddress] = useState<Address>();
  const [chainId, setChainId] = useState<number>();
  const [holder, setHolder] = useState<boolean>();
  const [hasProvider, setHasProvider] = useState(false);
  const [connecting, setConnecting] = useState(false);

  const readChain = useCallback(async () => {
    if (!window.ethereum) return;
    const hex = (await window.ethereum.request({ method: "eth_chainId" })) as string;
    setChainId(parseInt(hex, 16));
  }, []);

  useEffect(() => {
    const eth = window.ethereum;
    setHasProvider(!!eth);
    if (!eth) return;

    const onAccounts = (accs: string[]) => setAddress(accs[0] ? (accs[0] as Address) : undefined);
    const onChain = (hex: string) => setChainId(parseInt(hex, 16));
    eth.on?.("accountsChanged", onAccounts);
    eth.on?.("chainChanged", onChain);

    let wasConnected = false;
    try {
      wasConnected = localStorage.getItem(FLAG) === "1";
    } catch {
      /* storage unavailable */
    }
    if (wasConnected) {
      eth
        .request({ method: "eth_accounts" })
        .then((accs: string[]) => onAccounts(accs))
        .catch(() => undefined);
    }
    readChain().catch(() => undefined);
    return () => {
      eth.removeListener?.("accountsChanged", onAccounts);
      eth.removeListener?.("chainChanged", onChain);
    };
  }, [readChain]);

  useEffect(() => {
    setHolder(undefined);
    if (!address) return;
    let live = true;
    checkHolder(address).then((h) => live && setHolder(h));
    return () => {
      live = false;
    };
  }, [address]);

  const connect = useCallback(async () => {
    if (!window.ethereum) return;
    setConnecting(true);
    try {
      const accs = (await window.ethereum.request({ method: "eth_requestAccounts" })) as string[];
      setAddress(accs[0] as Address);
      try {
        localStorage.setItem(FLAG, "1");
      } catch {
        /* ignore */
      }
      await readChain();
    } finally {
      setConnecting(false);
    }
  }, [readChain]);

  const disconnect = useCallback(() => {
    setAddress(undefined);
    try {
      localStorage.removeItem(FLAG);
    } catch {
      /* ignore */
    }
  }, []);

  const switchChain = useCallback(async () => {
    if (!window.ethereum) return;
    const chainIdHex = numberToHex(CHAIN.id);
    try {
      await window.ethereum.request({ method: "wallet_switchEthereumChain", params: [{ chainId: chainIdHex }] });
    } catch (e) {
      if ((e as { code?: number }).code === 4902) {
        await window.ethereum.request({
          method: "wallet_addEthereumChain",
          params: [
            {
              chainId: chainIdHex,
              chainName: CHAIN.name,
              nativeCurrency: CHAIN.nativeCurrency,
              rpcUrls: ["https://bsc-dataseed.binance.org"],
              blockExplorerUrls: ["https://bscscan.com"],
            },
          ],
        });
      } else {
        throw e;
      }
    }
    await readChain();
  }, [readChain]);

  const write = useCallback(
    async (functionName: string, args: unknown[], value?: bigint) => {
      if (!window.ethereum || !address) throw new Error("Connect a wallet first.");
      if (!EVDA_ADDRESS) throw new Error("The contract isn't deployed yet.");
      const wc = createWalletClient({ account: address, chain: CHAIN, transport: custom(window.ethereum) });
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const hash = await wc.writeContract({ address: EVDA_ADDRESS, abi: evdaAbi, functionName, args, value, chain: CHAIN, account: address } as any);
      await publicClient.waitForTransactionReceipt({ hash });
      return hash;
    },
    [address],
  );

  const value = useMemo<WalletState>(
    () => ({
      address,
      chainOk: chainId === CHAIN.id,
      holder,
      hasProvider,
      connecting,
      connect,
      disconnect,
      switchChain,
      write,
    }),
    [address, chainId, holder, hasProvider, connecting, connect, disconnect, switchChain, write],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useWallet() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useWallet must be used inside WalletProvider");
  return v;
}
