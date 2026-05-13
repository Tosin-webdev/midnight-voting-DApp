/**
 * VotingAPI — high-level interface over the Midnight voting contract.
 *
 * Orchestrates the full lifecycle: deploy → initialize → addVoter →
 * voteCommit → advanceToReveal → voteReveal → advanceToFinal → getTally.
 */

import * as Voting from "@voting-compact/contract";
import { type ContractAddress } from "@midnight-ntwrk/compact-runtime";
import { type Logger } from "pino";
import {
  deployContract,
  findDeployedContract,
} from "@midnight-ntwrk/midnight-js-contracts";
// import { combineLatest, map, from, type Observable } from "rxjs";
import { map, from, switchMap, type Observable } from "rxjs";

import {
  VotingCompiledContract,
  createVotingPrivateState,
  votingPrivateStateKey,
} from "@voting-compact/contract";
import type { VotingProviders, VotingDerivedState } from "./types.js";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function randomBytes32(): Uint8Array {
  const buf = new Uint8Array(32);
  globalThis.crypto.getRandomValues(buf);
  return buf;
}

// ─── VotingAPI class ──────────────────────────────────────────────────────────

export class VotingAPI {
  readonly deployedContractAddress: ContractAddress;
  readonly state$: Observable<VotingDerivedState>;

  private constructor(
    private readonly deployedContract: any,
    private readonly providers: VotingProviders,
    private readonly logger?: Logger
  ) {
    this.deployedContractAddress =
      deployedContract.deployTxData.public.contractAddress;
    providers.privateStateProvider.setContractAddress(
      this.deployedContractAddress
    );

    this.state$ = providers.publicDataProvider
      .contractStateObservable(this.deployedContractAddress, { type: "latest" })
      .pipe(
        map((cs) => Voting.ledger(cs.data)),
        switchMap((ledger) =>
          from(
            providers.privateStateProvider.get(
              votingPrivateStateKey
            ) as Promise<Voting.VotingPrivateState>
          ).pipe(
            map((privateState) => {
              const myPk = ledger.organizer;
              const myVoterPkHex = this.hexOf(myPk);
              return {
                contractAddress: this.deployedContractAddress,
                phase: ledger.state,
                topic: ledger.topic.is_some ? ledger.topic.value : null,
                commitDeadline: ledger.commitDeadline,
                revealDeadline: ledger.revealDeadline,
                yesCount: ledger.yes,
                noCount: ledger.no,
                round: ledger.round,
                isOrganizer: this.hexOf(myPk) === this.hexOf(ledger.organizer),
                voterStatus: this.voterStatus(ledger, privateState, myPk),
                myVoterPkHex,
              } satisfies VotingDerivedState;
            })
          )
        )
      );
  }

  // ─── Organizer actions ───────────────────────────────────────────────────────

  async initialize(
    topic: string,
    commitDeadline: bigint,
    revealDeadline: bigint
  ): Promise<void> {
    this.logger?.info(`initialize: topic="${topic}"`);
    await this.deployedContract.callTx.initialize(
      topic,
      commitDeadline,
      revealDeadline
    );
  }

  async addVoter(voterPk: Uint8Array): Promise<void> {
    this.logger?.info(`addVoter: pk=${this.hexOf(voterPk)}`);
    await this.deployedContract.callTx.addVoter(voterPk);
  }

  async advanceToReveal(): Promise<void> {
    this.logger?.info("advanceToReveal");
    await this.deployedContract.callTx.advanceToReveal();
  }

  async advanceToFinal(): Promise<void> {
    this.logger?.info("advanceToFinal");
    await this.deployedContract.callTx.advanceToFinal();
  }

  // ─── Voter actions ───────────────────────────────────────────────────────────

  async voteCommit(ballot: boolean): Promise<void> {
    this.logger?.info(`voteCommit: ballot=${ballot}`);
    await this.deployedContract.callTx.voteCommit(ballot);
  }

  async voteReveal(): Promise<void> {
    this.logger?.info("voteReveal");
    await this.deployedContract.callTx.voteReveal();
  }

  async getTally(): Promise<{ yes: bigint; no: bigint }> {
    return this.deployedContract.callTx.getTally() as Promise<{
      yes: bigint;
      no: bigint;
    }>;
  }

  // ─── Static factory methods ─────────────────────────────────────────────────

  static async deploy(
    providers: VotingProviders,
    logger?: Logger
  ): Promise<VotingAPI> {
    logger?.info("deployContract");
    const secretKey = randomBytes32();
    const deployed = await deployContract(providers as any, {
      compiledContract: VotingCompiledContract,
      privateStateId: votingPrivateStateKey,
      initialPrivateState: createVotingPrivateState(secretKey),
    });
    return new VotingAPI(deployed, providers, logger);
  }

  static async join(
    providers: VotingProviders,
    contractAddress: ContractAddress,
    logger?: Logger
  ): Promise<VotingAPI> {
    logger?.info({ joinContract: contractAddress });
    providers.privateStateProvider.setContractAddress(contractAddress);
    const existing = (await providers.privateStateProvider.get(
      votingPrivateStateKey
    )) as any;
    const deployed = await findDeployedContract(providers as any, {
      contractAddress,
      compiledContract: VotingCompiledContract,
      privateStateId: votingPrivateStateKey,
      initialPrivateState:
        existing ?? createVotingPrivateState(randomBytes32()),
    });
    return new VotingAPI(deployed, providers, logger);
  }

  // ─── Utilities ───────────────────────────────────────────────────────────────

  private hexOf(bytes: Uint8Array): string {
    return Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }

  private voterStatus(
    ledger: Voting.Ledger,
    ps: Voting.VotingPrivateState,
    myPk: Uint8Array
  ): VotingDerivedState["voterStatus"] {
    if (ps.voterState === 2 /* revealed */) return "revealed";
    if (ps.voterState === 1 /* committed */) return "committed";
    if (ledger.eligibleVoters.findPathForLeaf(myPk) !== undefined)
      return "eligible";
    return "ineligible";
  }
}

export * from "./types.js";
