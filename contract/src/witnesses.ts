import type { WitnessContext } from "@midnight-ntwrk/compact-runtime";
import {
  type Ledger,
  type Witnesses,
  LocalState,
} from "./managed/voting/contract/index.js";

// ─── Private State ────────────────────────────────────────────────────────────

export type VotingPrivateState = {
  secretKey: Uint8Array;
  voterState: LocalState;
  vote: boolean | null;
};

export const createVotingPrivateState = (
  secretKey: Uint8Array
): VotingPrivateState => ({
  secretKey,
  voterState: LocalState.initial,
  vote: null,
});

export const votingPrivateStateKey = "votingPrivateState";

// ─── Witness Implementations ──────────────────────────────────────────────────

export const witnesses: Witnesses<VotingPrivateState> = {
  // Return the voter's 32-byte secret key.
  localSecretKey: ({
    privateState,
  }: WitnessContext<Ledger, VotingPrivateState>) => [
    privateState,
    privateState.secretKey,
  ],

  // Return the voter's current local phase (initial / committed / revealed).
  localState: ({
    privateState,
  }: WitnessContext<Ledger, VotingPrivateState>) => [
    privateState,
    privateState.voterState,
  ],

  // Advance local phase: initial → committed → revealed.
  localAdvanceState: ({
    privateState,
  }: WitnessContext<Ledger, VotingPrivateState>) => {
    const next =
      privateState.voterState === LocalState.initial
        ? LocalState.committed
        : LocalState.revealed;
    return [{ ...privateState, voterState: next }, []];
  },

  // Store the ballot choice in private state (called during voteCommit).
  localRecordVote: (
    { privateState }: WitnessContext<Ledger, VotingPrivateState>,
    vote_0: boolean
  ) => [{ ...privateState, vote: vote_0 }, []],

  // Return the stored ballot as Maybe<Boolean>.
  localVoteCast: ({
    privateState,
  }: WitnessContext<Ledger, VotingPrivateState>) => [
    privateState,
    privateState.vote !== null
      ? { is_some: true, value: privateState.vote }
      : { is_some: false, value: false },
  ],

  // Look up a Merkle path for the voter's public key in the eligibleVoters tree.
  // The ledger is passed via WitnessContext so the circuit gets a live, provable
  // path that reflects the current on-chain tree state.
  localPathOfPk: (
    { privateState, ledger }: WitnessContext<Ledger, VotingPrivateState>,
    pk_0: Uint8Array
  ) => {
    const path = ledger.eligibleVoters.findPathForLeaf(pk_0);
    return [
      privateState,
      path !== undefined
        ? { is_some: true, value: path }
        : { is_some: false, value: { leaf: pk_0, path: [] as any[] } },
    ];
  },

  // Look up a Merkle path for a committed vote hash in the committedVotes tree.
  localPathOfCm: (
    { privateState, ledger }: WitnessContext<Ledger, VotingPrivateState>,
    cm_0: Uint8Array
  ) => {
    const path = ledger.committedVotes.findPathForLeaf(cm_0);
    return [
      privateState,
      path !== undefined
        ? { is_some: true, value: path }
        : { is_some: false, value: { leaf: cm_0, path: [] as any[] } },
    ];
  },
};
