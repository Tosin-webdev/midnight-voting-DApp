import type * as __compactRuntime from '@midnight-ntwrk/compact-runtime';

export enum LedgerState { setup = 0, commit = 1, reveal = 2, final = 3 }

export enum LocalState { initial = 0, committed = 1, revealed = 2 }

export type Tally = { yes: bigint; no: bigint };

export type Witnesses<PS> = {
  localSecretKey(context: __compactRuntime.WitnessContext<Ledger, PS>): [PS, Uint8Array];
  localState(context: __compactRuntime.WitnessContext<Ledger, PS>): [PS, LocalState];
  localAdvanceState(context: __compactRuntime.WitnessContext<Ledger, PS>): [PS, []];
  localRecordVote(context: __compactRuntime.WitnessContext<Ledger, PS>,
                  vote_0: boolean): [PS, []];
  localVoteCast(context: __compactRuntime.WitnessContext<Ledger, PS>): [PS, { is_some: boolean,
                                                                              value: boolean
                                                                            }];
  localPathOfPk(context: __compactRuntime.WitnessContext<Ledger, PS>,
                pk_0: Uint8Array): [PS, { is_some: boolean,
                                          value: { leaf: Uint8Array,
                                                   path: { sibling: { field: bigint
                                                                    },
                                                           goes_left: boolean
                                                         }[]
                                                 }
                                        }];
  localPathOfCm(context: __compactRuntime.WitnessContext<Ledger, PS>,
                cm_0: Uint8Array): [PS, { is_some: boolean,
                                          value: { leaf: Uint8Array,
                                                   path: { sibling: { field: bigint
                                                                    },
                                                           goes_left: boolean
                                                         }[]
                                                 }
                                        }];
}

export type ImpureCircuits<PS> = {
  initialize(context: __compactRuntime.CircuitContext<PS>,
             newTopic_0: string,
             newCommitDeadline_0: bigint,
             newRevealDeadline_0: bigint): __compactRuntime.CircuitResults<PS, []>;
  addVoter(context: __compactRuntime.CircuitContext<PS>, voterPk_0: Uint8Array): __compactRuntime.CircuitResults<PS, []>;
  voteCommit(context: __compactRuntime.CircuitContext<PS>, ballot_0: boolean): __compactRuntime.CircuitResults<PS, []>;
  voteReveal(context: __compactRuntime.CircuitContext<PS>): __compactRuntime.CircuitResults<PS, []>;
  advanceToReveal(context: __compactRuntime.CircuitContext<PS>): __compactRuntime.CircuitResults<PS, []>;
  advanceToFinal(context: __compactRuntime.CircuitContext<PS>): __compactRuntime.CircuitResults<PS, []>;
  getTally(context: __compactRuntime.CircuitContext<PS>): __compactRuntime.CircuitResults<PS, Tally>;
}

export type ProvableCircuits<PS> = {
  initialize(context: __compactRuntime.CircuitContext<PS>,
             newTopic_0: string,
             newCommitDeadline_0: bigint,
             newRevealDeadline_0: bigint): __compactRuntime.CircuitResults<PS, []>;
  addVoter(context: __compactRuntime.CircuitContext<PS>, voterPk_0: Uint8Array): __compactRuntime.CircuitResults<PS, []>;
  voteCommit(context: __compactRuntime.CircuitContext<PS>, ballot_0: boolean): __compactRuntime.CircuitResults<PS, []>;
  voteReveal(context: __compactRuntime.CircuitContext<PS>): __compactRuntime.CircuitResults<PS, []>;
  advanceToReveal(context: __compactRuntime.CircuitContext<PS>): __compactRuntime.CircuitResults<PS, []>;
  advanceToFinal(context: __compactRuntime.CircuitContext<PS>): __compactRuntime.CircuitResults<PS, []>;
  getTally(context: __compactRuntime.CircuitContext<PS>): __compactRuntime.CircuitResults<PS, Tally>;
}

export type PureCircuits = {
}

export type Circuits<PS> = {
  initialize(context: __compactRuntime.CircuitContext<PS>,
             newTopic_0: string,
             newCommitDeadline_0: bigint,
             newRevealDeadline_0: bigint): __compactRuntime.CircuitResults<PS, []>;
  addVoter(context: __compactRuntime.CircuitContext<PS>, voterPk_0: Uint8Array): __compactRuntime.CircuitResults<PS, []>;
  voteCommit(context: __compactRuntime.CircuitContext<PS>, ballot_0: boolean): __compactRuntime.CircuitResults<PS, []>;
  voteReveal(context: __compactRuntime.CircuitContext<PS>): __compactRuntime.CircuitResults<PS, []>;
  advanceToReveal(context: __compactRuntime.CircuitContext<PS>): __compactRuntime.CircuitResults<PS, []>;
  advanceToFinal(context: __compactRuntime.CircuitContext<PS>): __compactRuntime.CircuitResults<PS, []>;
  getTally(context: __compactRuntime.CircuitContext<PS>): __compactRuntime.CircuitResults<PS, Tally>;
}

export type Ledger = {
  readonly organizer: Uint8Array;
  readonly state: LedgerState;
  readonly topic: { is_some: boolean, value: string };
  readonly round: bigint;
  readonly commitDeadline: bigint;
  readonly revealDeadline: bigint;
  eligibleVoters: {
    isFull(): boolean;
    checkRoot(rt_0: { field: bigint }): boolean;
    root(): __compactRuntime.MerkleTreeDigest;
    firstFree(): bigint;
    pathForLeaf(index_0: bigint, leaf_0: Uint8Array): __compactRuntime.MerkleTreePath<Uint8Array>;
    findPathForLeaf(leaf_0: Uint8Array): __compactRuntime.MerkleTreePath<Uint8Array> | undefined;
    history(): Iterator<__compactRuntime.MerkleTreeDigest>
  };
  committedVotes: {
    isFull(): boolean;
    checkRoot(rt_0: { field: bigint }): boolean;
    root(): __compactRuntime.MerkleTreeDigest;
    firstFree(): bigint;
    pathForLeaf(index_0: bigint, leaf_0: Uint8Array): __compactRuntime.MerkleTreePath<Uint8Array>;
    findPathForLeaf(leaf_0: Uint8Array): __compactRuntime.MerkleTreePath<Uint8Array> | undefined;
    history(): Iterator<__compactRuntime.MerkleTreeDigest>
  };
  committed: {
    isEmpty(): boolean;
    size(): bigint;
    member(elem_0: Uint8Array): boolean;
    [Symbol.iterator](): Iterator<Uint8Array>
  };
  revealed: {
    isEmpty(): boolean;
    size(): bigint;
    member(elem_0: Uint8Array): boolean;
    [Symbol.iterator](): Iterator<Uint8Array>
  };
  readonly yes: bigint;
  readonly no: bigint;
}

export type ContractReferenceLocations = any;

export declare const contractReferenceLocations : ContractReferenceLocations;

export declare class Contract<PS = any, W extends Witnesses<PS> = Witnesses<PS>> {
  witnesses: W;
  circuits: Circuits<PS>;
  impureCircuits: ImpureCircuits<PS>;
  provableCircuits: ProvableCircuits<PS>;
  constructor(witnesses: W);
  initialState(context: __compactRuntime.ConstructorContext<PS>): __compactRuntime.ConstructorResult<PS>;
}

export declare function ledger(state: __compactRuntime.StateValue | __compactRuntime.ChargedState): Ledger;
export declare const pureCircuits: PureCircuits;
