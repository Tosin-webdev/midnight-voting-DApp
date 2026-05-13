import { CompiledContract } from "@midnight-ntwrk/compact-js";

export * from "./managed/voting/contract/index.js";
export * from "./witnesses.js";

import * as CompiledVotingContract from "./managed/voting/contract/index.js";
import * as Witnesses from "./witnesses.js";

// The compiled contract object wires together the generated ZK circuits,
// the witness implementations, and the compiled asset paths.
// This is what gets passed to deployContract() or findDeployedContract().
export const VotingCompiledContract = CompiledContract.make<
  CompiledVotingContract.Contract<Witnesses.VotingPrivateState>
>("Voting", CompiledVotingContract.Contract<Witnesses.VotingPrivateState>).pipe(
  CompiledContract.withWitnesses(Witnesses.witnesses),
  CompiledContract.withCompiledFileAssets("./managed/voting")
);
