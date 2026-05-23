/**
 * Example Midnight Voting DApp frontend.
 *
 * Shows the complete UX flow:
 *  1. Connect 1AM wallet
 *  2. Deploy (organizer) or join (voter) a voting contract
 *  3. Organizer: set topic, add voters, advance phases
 *  4. Voter: commit → reveal
 *  5. View live tally
 */

import { useState, useEffect, useCallback } from "react";
import { VotingClient, detectWallet } from "./voting-client.js";
import type { VotingAPI } from "../../api/src/index.js";
import type { VotingDerivedState } from "../../api/src/types.js";
import { LedgerState } from "../../contract/src/managed/voting/contract/index.js";

// ─── Types ────────────────────────────────────────────────────────────────────

type Screen =
  | { tag: "home" }
  | { tag: "deploying" }
  | { tag: "joining" }
  | { tag: "connected"; api: VotingAPI };

// ─── Helpers ──────────────────────────────────────────────────────────────────

const PHASE_LABELS: Record<number, string> = {
  [LedgerState.setup]: "Setup",
  [LedgerState.commit]: "Commit",
  [LedgerState.reveal]: "Reveal",
  [LedgerState.final]: "Final",
};

function formatDeadline(secs: bigint): string {
  if (secs === 0n) return "—";
  return new Date(Number(secs) * 1000).toLocaleString();
}

// ─── Shared UI components ─────────────────────────────────────────────────────

function Card({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div
      style={{
        border: "1px solid #333",
        borderRadius: 8,
        padding: "1rem",
        marginBottom: "1rem",
      }}
    >
      <h3 style={{ color: "#9b8ae8", marginBottom: "0.75rem" }}>{title}</h3>
      {children}
    </div>
  );
}

function Btn({
  onClick,
  disabled = false,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        background: disabled ? "#333" : "#6c5ce7",
        color: "#fff",
        border: "none",
        borderRadius: 6,
        padding: "0.5rem 1rem",
        cursor: disabled ? "not-allowed" : "pointer",
        marginRight: 8,
        marginTop: 4,
      }}
    >
      {children}
    </button>
  );
}

// ─── Screens ──────────────────────────────────────────────────────────────────

function HomeScreen({ onConnect }: { onConnect: (screen: Screen) => void }) {
  const [joinAddr, setJoinAddr] = useState("");
  const [err, setErr] = useState("");
  // Extensions inject window.midnight after the page loads — poll briefly.
  const [walletAvailable, setWalletAvailable] = useState(false);
  useEffect(() => {
    const check = () => setWalletAvailable(Boolean(detectWallet()));
    check();
    const t = setTimeout(check, 800);
    return () => clearTimeout(t);
  }, []);

  const toErrString = (e: any): string => {
    // Effect library wraps all errors in FiberFailure — unwrap the real cause.
    if (e?._id === "FiberFailure") {
      const cause = e.cause;
      // _tag: 'Fail'  → cause.failure is the error object
      // _tag: 'Die'   → cause.defect is the thrown value
      const failure = cause?.failure;

      // SubmissionError / DeployTxFailedError — extract as much info as possible
      if (
        failure?._tag === "SubmissionError" ||
        failure?._tag === "DeployTxFailedError"
      ) {
        const inner = failure.cause?.message ?? failure.message ?? failure._tag;
        const txData = failure.cause?.txData ?? failure.txData;
        if (txData) {
          const status = txData.status ?? "?";
          const segs = txData.segmentStatusMap
            ? JSON.stringify(Object.fromEntries(txData.segmentStatusMap))
            : "n/a";
          return `Transaction failed on-chain (status: ${status}, segments: ${segs}). ${inner}`;
        }
        return inner ?? failure._tag;
      }

      const inner =
        failure?.cause?.message ??
        failure?.message ??
        cause?.error?.message ??
        cause?.defect?.message ??
        (typeof failure === "string" ? failure : null) ??
        (typeof cause?.defect === "string" ? cause.defect : null) ??
        JSON.stringify(cause ?? e);
      return toErrString({ message: inner });
    }
    const msg: string = e?.message ?? String(e) ?? "";
    if (
      msg.includes("Could not establish connection") ||
      msg.includes("Receiving end does not exist") ||
      msg.includes("message channel closed") ||
      msg.includes("shutdown")
    ) {
      return "Wallet extension went to sleep during the operation. Open the 1AM wallet popup and keep it open, then try again.";
    }
    if (msg.includes("proverServerUri") || msg.includes("prover")) {
      return msg;
    }
    return msg || JSON.stringify(e) || "Unknown error";
  };

  const handleDeploy = async () => {
    setErr("");
    onConnect({ tag: "deploying" });
    try {
      const client = await VotingClient.connect();
      const api = await client.deploy();
      onConnect({ tag: "connected", api });
    } catch (e: any) {
      console.error("[deploy] raw error:", e);
      const bigIntSafe = (_k: string, v: any) =>
        typeof v === "bigint"
          ? v.toString()
          : v instanceof Uint8Array
          ? `<bytes[${v.length}]>`
          : v;
      const failure = e?.cause?.failure;
      if (failure) {
        console.error("[deploy] _tag:", failure._tag);
        console.error("[deploy] message:", failure.message);
        // inner cause (what 1AM wallet actually received from the node)
        const inner = failure.cause;
        console.error("[deploy] cause._tag:", inner?._tag);
        console.error("[deploy] cause.message:", inner?.message);
        console.error("[deploy] cause.cause:", inner?.cause);
        // txData — look in both levels
        const txData = failure.txData ?? inner?.txData;
        if (txData) {
          console.error("[deploy] txData keys:", Object.keys(txData));
          console.error("[deploy] txData.status:", txData.status);
          console.error(
            "[deploy] txData.segmentStatusMap:",
            txData.segmentStatusMap
          );
          console.error(
            "[deploy] txData (full):",
            JSON.stringify(txData, bigIntSafe, 2)
          );
        }
        // full dump of everything
        console.error(
          "[deploy] full failure dump:",
          JSON.stringify(failure, bigIntSafe, 2)
        );
      } else {
        console.error("[deploy] cause:", e?.cause);
        console.error(
          "[deploy] stringified:",
          JSON.stringify(e, bigIntSafe, 2)
        );
      }
      setErr(toErrString(e));
      onConnect({ tag: "home" });
    }
  };

  const handleJoin = async () => {
    if (!joinAddr.trim()) return;
    setErr("");
    onConnect({ tag: "joining" });
    try {
      const client = await VotingClient.connect();
      const api = await client.join(joinAddr.trim());
      onConnect({ tag: "connected", api });
    } catch (e: any) {
      console.error("[join] failed:", e);
      setErr(toErrString(e));
      onConnect({ tag: "home" });
    }
  };

  return (
    <div>
      <h1 style={{ marginBottom: "2rem", color: "#9b8ae8" }}>
        Midnight Voting DApp
      </h1>
      {!walletAvailable && (
        <p style={{ color: "#e84393", marginBottom: "1rem", fontSize: 14 }}>
          1AM wallet extension not detected. Install it and refresh this page.
        </p>
      )}
      <Card title="Deploy new election">
        <p style={{ marginBottom: "0.75rem", color: "#aaa", fontSize: 14 }}>
          Become the organizer — you will set the topic, add voters, and control
          phase advancement.
        </p>
        <Btn onClick={handleDeploy} disabled={!walletAvailable}>
          Connect 1AM &amp; Deploy
        </Btn>
      </Card>
      <Card title="Join existing election">
        <input
          id="join-addr"
          name="join-addr"
          placeholder="Contract address"
          value={joinAddr}
          onChange={(e) => setJoinAddr(e.target.value)}
          style={{
            width: "100%",
            padding: "0.4rem 0.6rem",
            borderRadius: 6,
            border: "1px solid #444",
            background: "#1a1a1a",
            color: "#e8e8e8",
            marginBottom: 8,
          }}
        />
        <Btn
          onClick={handleJoin}
          disabled={!walletAvailable || !joinAddr.trim()}
        >
          Connect 1AM &amp; Join
        </Btn>
      </Card>
      {err && <p style={{ color: "#e84393" }}>{err}</p>}
    </div>
  );
}

function VotingScreen({ api }: { api: VotingAPI }) {
  const [state, setState] = useState<VotingDerivedState | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  // Subscribe to live ledger state.
  useEffect(() => {
    const sub = api.state$.subscribe({ next: setState });
    return () => sub.unsubscribe();
  }, [api]);

  // Organizer setup form.
  const [topic, setTopic] = useState("");
  const [commitHours, setCommitHrs] = useState("24");
  const [revealHours, setRevealHrs] = useState("48");
  const [voterPk, setVoterPk] = useState("");

  const wrap = useCallback(async (fn: () => Promise<void>) => {
    setErr("");
    setBusy(true);
    try {
      await fn();
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }, []);

  if (!state) return <p>Loading contract state…</p>;

  const phase = PHASE_LABELS[state.phase] ?? "?";

  return (
    <div>
      <h1 style={{ color: "#9b8ae8", marginBottom: "1.5rem" }}>
        {state.topic ?? "No topic set"}
      </h1>

      {/* ─── Status bar ────────────────────────────────────────────────── */}
      <Card title="Status">
        <table
          style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}
        >
          <tbody>
            {(
              [
                ["Contract", state.contractAddress],
                ["Phase", phase],
                ["Commit deadline", formatDeadline(state.commitDeadline)],
                ["Reveal deadline", formatDeadline(state.revealDeadline)],
                ["Round", String(state.round)],
                [
                  "You are",
                  state.isOrganizer
                    ? "Organizer"
                    : `Voter (${state.voterStatus})`,
                ],
                ["Your voter PK", state.myVoterPkHex],
              ] as [string, string][]
            ).map(([k, v]) => (
              <tr key={k} style={{ borderBottom: "1px solid #222" }}>
                <td style={{ padding: "4px 8px", color: "#888" }}>{k}</td>
                <td style={{ padding: "4px 8px", wordBreak: "break-all", fontFamily: k === "Contract" || k === "Your voter PK" ? "monospace" : "inherit" }}>
                  {v}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      {/* ─── Organizer panel ───────────────────────────────────────────── */}
      {state.isOrganizer && state.phase === LedgerState.setup && (
        <Card title="Initialize election">
          <input
            id="proposal-topic"
            name="proposal-topic"
            placeholder="Proposal topic"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            style={{
              width: "100%",
              padding: "0.4rem 0.6rem",
              borderRadius: 6,
              border: "1px solid #444",
              background: "#1a1a1a",
              color: "#e8e8e8",
              marginBottom: 8,
            }}
          />
          <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
            <div>
              <label style={{ fontSize: 12, color: "#888" }}>
                Commit window (hours)
              </label>
              <input
                type="number"
                value={commitHours}
                onChange={(e) => setCommitHrs(e.target.value)}
                style={{
                  display: "block",
                  width: 120,
                  padding: "0.3rem",
                  borderRadius: 6,
                  border: "1px solid #444",
                  background: "#1a1a1a",
                  color: "#e8e8e8",
                }}
              />
            </div>
            <div>
              <label style={{ fontSize: 12, color: "#888" }}>
                Reveal window (hours)
              </label>
              <input
                type="number"
                value={revealHours}
                onChange={(e) => setRevealHrs(e.target.value)}
                style={{
                  display: "block",
                  width: 120,
                  padding: "0.3rem",
                  borderRadius: 6,
                  border: "1px solid #444",
                  background: "#1a1a1a",
                  color: "#e8e8e8",
                }}
              />
            </div>
          </div>
          <Btn
            disabled={busy || !topic.trim()}
            onClick={() =>
              wrap(async () => {
                const nowS = BigInt(Math.floor(Date.now() / 1000));
                await api.initialize(
                  topic,
                  nowS + BigInt(Number(commitHours) * 3600),
                  nowS + BigInt(Number(revealHours) * 3600)
                );
              })
            }
          >
            Initialize
          </Btn>
        </Card>
      )}

      {state.isOrganizer && state.phase === LedgerState.commit && (
        <Card title="Add voter">
          <p style={{ fontSize: 12, color: "#888", marginBottom: 6 }}>
            Your voter PK (copy → paste below to add yourself):&nbsp;
            <span
              style={{
                fontFamily: "monospace",
                wordBreak: "break-all",
                color: "#ccc",
              }}
            >
              {state.myVoterPkHex}
            </span>
          </p>
          <div style={{ display: "flex", gap: 6, marginBottom: 8 }}>
            <input
              id="voter-pk"
              name="voter-pk"
              placeholder="Voter public key (hex, 64 chars)"
              value={voterPk}
              onChange={(e) => setVoterPk(e.target.value)}
              style={{
                flex: 1,
                padding: "0.4rem 0.6rem",
                borderRadius: 6,
                border: "1px solid #444",
                background: "#1a1a1a",
                color: "#e8e8e8",
              }}
            />
            <button
              onClick={() => setVoterPk(state.myVoterPkHex)}
              style={{
                padding: "0.4rem 0.6rem",
                borderRadius: 6,
                border: "1px solid #555",
                background: "#2a2a2a",
                color: "#ccc",
                cursor: "pointer",
                whiteSpace: "nowrap",
              }}
            >
              Add me
            </button>
          </div>
          <Btn
            disabled={busy || voterPk.length !== 64}
            onClick={() =>
              wrap(async () => {
                const pk = Uint8Array.from(
                  voterPk.match(/.{2}/g)!.map((b) => parseInt(b, 16))
                );
                await api.addVoter(pk);
                setVoterPk("");
              })
            }
          >
            Add Voter
          </Btn>
        </Card>
      )}

      {/* Phase advance buttons (anyone can call when deadline passes) */}
      {state.phase === LedgerState.commit && (
        <Card title="Advance phases">
          <Btn
            disabled={busy}
            onClick={() => wrap(() => api.advanceToReveal())}
          >
            Advance → Reveal
          </Btn>
          <p style={{ fontSize: 12, color: "#888", marginTop: 8 }}>
            Only works after the commit deadline:{" "}
            {formatDeadline(state.commitDeadline)}
          </p>
        </Card>
      )}
      {state.phase === LedgerState.reveal && (
        <Card title="Advance phases">
          <Btn disabled={busy} onClick={() => wrap(() => api.advanceToFinal())}>
            Advance → Final
          </Btn>
          <p style={{ fontSize: 12, color: "#888", marginTop: 8 }}>
            Only works after the reveal deadline:{" "}
            {formatDeadline(state.revealDeadline)}
          </p>
        </Card>
      )}

      {/* ─── Voter panel ───────────────────────────────────────────────── */}
      {state.phase === LedgerState.commit &&
        state.voterStatus === "eligible" && (
          <Card title="Cast your vote (commit phase)">
            <p style={{ fontSize: 14, color: "#aaa", marginBottom: 8 }}>
              Your vote is hidden. Only its cryptographic commitment is stored
              on-chain. You will reveal it in the next phase.
            </p>
            <Btn
              disabled={busy}
              onClick={() => wrap(() => api.voteCommit(true))}
            >
              Vote YES
            </Btn>
            <Btn
              disabled={busy}
              onClick={() => wrap(() => api.voteCommit(false))}
            >
              Vote NO
            </Btn>
          </Card>
        )}

      {state.phase === LedgerState.reveal &&
        state.voterStatus === "committed" && (
          <Card title="Reveal your vote">
            <p style={{ fontSize: 14, color: "#aaa", marginBottom: 8 }}>
              Your ZK proof shows that your revealed vote matches the earlier
              commitment — without exposing your secret key.
            </p>
            <Btn disabled={busy} onClick={() => wrap(() => api.voteReveal())}>
              Reveal Vote
            </Btn>
          </Card>
        )}

      {/* ─── Tally ─────────────────────────────────────────────────────── */}
      {state.phase === LedgerState.final && (
        <Card title="Final tally">
          <div
            style={{
              display: "flex",
              gap: "2rem",
              fontSize: 32,
              padding: "1rem 0",
            }}
          >
            <span style={{ color: "#00b894" }}>
              ✓ YES: {String(state.yesCount)}
            </span>
            <span style={{ color: "#e84393" }}>
              ✗ NO: {String(state.noCount)}
            </span>
          </div>
          <p style={{ color: "#aaa", fontSize: 14 }}>
            {state.yesCount > state.noCount
              ? "Proposal passed."
              : state.yesCount < state.noCount
              ? "Proposal rejected."
              : "Tie — no majority."}
          </p>
        </Card>
      )}

      {err && <p style={{ color: "#e84393", marginTop: 8 }}>Error: {err}</p>}
    </div>
  );
}

// ─── Root app ─────────────────────────────────────────────────────────────────

export function App() {
  const [screen, setScreen] = useState<Screen>({ tag: "home" });

  if (screen.tag === "deploying" || screen.tag === "joining") {
    return (
      <div style={{ textAlign: "center", paddingTop: "4rem" }}>
        <p style={{ color: "#9b8ae8" }}>
          {screen.tag === "deploying"
            ? "Deploying contract…"
            : "Joining contract…"}
        </p>
      </div>
    );
  }

  if (screen.tag === "connected") {
    return <VotingScreen api={screen.api} />;
  }

  return <HomeScreen onConnect={setScreen} />;
}
