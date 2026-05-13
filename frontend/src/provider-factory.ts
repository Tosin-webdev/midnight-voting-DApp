import type { ConnectedAPI } from "@midnight-ntwrk/dapp-connector-api";
import {
  Binding,
  Proof,
  SignatureEnabled,
  Transaction,
  type FinalizedTransaction,
  type TransactionId,
} from "@midnight-ntwrk/ledger-v8";
import { FetchZkConfigProvider } from "@midnight-ntwrk/midnight-js-fetch-zk-config-provider";
import { httpClientProofProvider } from "@midnight-ntwrk/midnight-js-http-client-proof-provider";
import { type UnboundTransaction } from "@midnight-ntwrk/midnight-js-types";
import { indexerPublicDataProvider } from "@midnight-ntwrk/midnight-js-indexer-public-data-provider";
import { fromHex, toHex } from "@midnight-ntwrk/compact-runtime";
import { setNetworkId } from "@midnight-ntwrk/midnight-js-network-id";
import { inMemoryPrivateStateProvider } from "./in-memory-private-state-provider.js";
import type { VotingProviders } from "../../api/src/types.js";

export async function buildBrowserProviders(
  walletApi: ConnectedAPI
): Promise<VotingProviders> {
  const config = await walletApi.getConfiguration();
  console.log("[providers] wallet config:", JSON.stringify(config, null, 2));
  setNetworkId(config.networkId);

  const shieldedAddresses = await walletApi.getShieldedAddresses();
  console.log(
    "[providers] coinPublicKey:",
    shieldedAddresses.shieldedCoinPublicKey
  );
  console.log(
    "[providers] encPublicKey: ",
    shieldedAddresses.shieldedEncryptionPublicKey
  );

  const zkConfigProvider = new FetchZkConfigProvider<string>(
    window.location.origin,
    fetch.bind(window)
  );

  // Follow the official bboard example: always use httpClientProofProvider with
  // the wallet's proverServerUri.  getProvingProvider exists on some wallet
  // builds but its handling of missing ZSwap key material can silently produce
  // invalid proofs that the node rejects with SubmissionError.
  const proverUri = config.proverServerUri;
  if (!proverUri) {
    throw new Error(
      "Wallet configuration does not include a proverServerUri. " +
        "Make sure you are connected to the Midnight preview network in your wallet " +
        "and that the wallet extension is up to date."
    );
  }
  console.log("[providers] using httpClientProofProvider:", proverUri);
  const proofProvider = httpClientProofProvider(proverUri, zkConfigProvider);

  return {
    privateStateProvider: inMemoryPrivateStateProvider(),
    publicDataProvider: indexerPublicDataProvider(
      config.indexerUri,
      config.indexerWsUri
    ),
    zkConfigProvider,
    proofProvider,
    walletProvider: {
      getCoinPublicKey(): string {
        return shieldedAddresses.shieldedCoinPublicKey;
      },
      getEncryptionPublicKey(): string {
        return shieldedAddresses.shieldedEncryptionPublicKey;
      },
      balanceTx: async (
        tx: UnboundTransaction,
        _ttl?: Date
      ): Promise<FinalizedTransaction> => {
        console.log("[wallet] balanceTx: serializing…");
        const serialized = toHex(tx.serialize());
        console.log("[wallet] balanceTx: calling balanceUnsealedTransaction…");
        const balanced = await walletApi.balanceUnsealedTransaction(serialized);
        console.log("[wallet] balanceTx: deserializing result…");
        return Transaction.deserialize<SignatureEnabled, Proof, Binding>(
          "signature",
          "proof",
          "binding",
          fromHex(balanced.tx)
        );
      },
    },
    midnightProvider: {
      submitTx: async (tx: FinalizedTransaction): Promise<TransactionId> => {
        const hex = toHex(tx.serialize());
        console.log("[wallet] submitTx: tx length =", hex.length / 2, "bytes");
        await walletApi.submitTransaction(hex);
        const id = tx.identifiers()[0];
        console.log("[wallet] submitTx: submitted, txId =", id);
        return id;
      },
    },
  } as unknown as VotingProviders;
}
