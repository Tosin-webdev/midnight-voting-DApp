import type { ContractAddress } from "@midnight-ntwrk/compact-runtime";
import type {
  ContractProviders,
  DeployedContract,
} from "@midnight-ntwrk/midnight-js-contracts";
import type {
  Contract,
  Witnesses,
  LedgerState,
} from "@voting-compact/contract";
import type { VotingPrivateState } from "@voting-compact/contract";

// ─── Provider bundle used throughout the API ──────────────────────────────────

export type VotingContract = Contract<
  VotingPrivateState,
  Witnesses<VotingPrivateState>
>;

export type VotingProviders = ContractProviders<VotingContract>;

// ─── Observable state derived from ledger + private state ─────────────────────

export type VotingDerivedState = {
  contractAddress: ContractAddress;
  phase: LedgerState;
  topic: string | null;
  commitDeadline: bigint;
  revealDeadline: bigint;
  yesCount: bigint;
  noCount: bigint;
  round: bigint;
  isOrganizer: boolean;
  voterStatus: "ineligible" | "eligible" | "committed" | "revealed";
  myVoterPkHex: string;
};

export type DeployedVotingContract = DeployedContract<VotingContract>;
