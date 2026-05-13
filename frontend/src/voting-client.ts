import type { InitialAPI } from "@midnight-ntwrk/dapp-connector-api";
// import {
//   VotingAPI,
//   type VotingProviders,
// } from "@voting-compact/api/src/index.js";

import { VotingAPI, type VotingProviders } from "@voting-compact/api";

// Set VITE_NETWORK_ID in frontend/.env to match your wallet's active network.
// Default "preview" works for 1AM wallet on the preview network.
const NETWORK_ID: string =
  (import.meta.env.VITE_NETWORK_ID as string | undefined) ?? "preview";

export type InjectedWallet = {
  uuid: string;
  name: string;
  icon: string;
  apiVersion: string;
  api: InitialAPI;
};

/** Enumerate all compliant Midnight wallets from window.midnight. */
export function listInjectedWallets(): InjectedWallet[] {
  if (typeof window === "undefined") return [];
  const root = window.midnight;
  if (!root || typeof root !== "object") return [];

  const wallets: InjectedWallet[] = [];
  for (const [uuid, entry] of Object.entries(root)) {
    const w = entry as Partial<InitialAPI> & { uuid?: string };
    if (!w || typeof w !== "object" || !w.name) continue;
    wallets.push({
      uuid,
      name: w.name,
      icon: (w as any).icon ?? "",
      apiVersion: (w as any).apiVersion ?? "",
      api: w as InitialAPI,
    });
  }
  return wallets;
}

/** Returns the first available wallet, or undefined if none injected yet. */
export function detectWallet(): InjectedWallet | undefined {
  return listInjectedWallets()[0];
}

export class VotingClient {
  private constructor(private readonly providers: VotingProviders) {}

  static async connect(): Promise<VotingClient> {
    const wallet = detectWallet();
    if (!wallet) {
      throw new Error(
        "Midnight wallet extension not found. Install the 1AM wallet extension and refresh."
      );
    }

    // v4 API: connect(networkId) triggers the wallet authorization modal.
    const connectedApi = await wallet.api.connect(NETWORK_ID);

    const { buildBrowserProviders } = await import("./provider-factory.js");
    const providers = await buildBrowserProviders(connectedApi);

    return new VotingClient(providers as VotingProviders);
  }

  async deploy(): Promise<VotingAPI> {
    return VotingAPI.deploy(this.providers);
  }

  async join(contractAddress: string): Promise<VotingAPI> {
    return VotingAPI.join(this.providers, contractAddress as any);
  }
}
