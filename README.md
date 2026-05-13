# Midnight Voting DApp

A commit-reveal voting application built on the [Midnight](https://midnight.network) blockchain using Compact smart contracts and the 1AM wallet.

## How it works

Voting follows a four-phase lifecycle enforced by the on-chain contract:

1. **Setup** — organizer deploys the contract, sets the topic, commit/reveal deadlines, and adds eligible voter public keys
2. **Commit** — voters submit an encrypted commitment of their ballot (yes/no) without revealing it
3. **Reveal** — voters submit a ZK proof that their revealed vote matches their earlier commitment, without exposing their secret key
4. **Final** — organizer advances to final and the tally becomes visible


## Project structure

```
voting_compact1/
├── contract/        # Compact smart contract (voting.compact) + compiled ZK output
├── api/             # TypeScript API layer (VotingAPI class)
├── frontend/        # React + Vite frontend (App.tsx)
└── test/            # Vitest test suite (runs without a live network)
```

## Prerequisites

- **Node.js v22+** — `node --version`
- **VS Code** (recommended)
- **Google Chrome** with the **1AM wallet** extension installed and connected to the preview network

Install the Compact toolchain:

```bash
curl --proto '=https' --tlsv1.2 -LsSf https://github.com/midnightntwrk/compact/releases/latest/download/compact-installer.sh | sh
source ~/.zshrc   # or source ~/.bashrc for bash users
compact update
compact --version
compact compile --version
```

This project requires Compact language version `>= 0.22` (tested on `0.31.0`).

> **No local proof server needed.** The 1AM wallet provides a remote prover. When you connect the wallet, the DApp reads the prover address from the wallet configuration and routes all proof requests there automatically.

## Setup

```bash
npm install
```

## Compile the contract

```bash
npm run compact
```

Runs `compact compile src/voting.compact src/managed/voting` inside the `contract` workspace and generates:
- TypeScript bindings for the contract
- ZK proving/verifying keys (`keys/`)
- ZK intermediate representation (`zkir/`)

This step must be run before building or testing.

## Build

```bash
npm run build
```

Compiles `contract` first, then `api`. The order matters — `api` imports from `contract/dist/`, which only exists after the contract build completes.

## Environment

The frontend reads one optional environment variable:

```
VITE_NETWORK_ID=preview   # default — matches the 1AM wallet on the preview testnet
```

To override, create `frontend/.env`:

```
VITE_NETWORK_ID=mainnet
```

If the file is absent, `"preview"` is used automatically.

## Run the frontend

```bash
npm run dev
```

Opens the Vite dev server (defaults to `localhost:5173`, increments to `5174` etc. if that port is in use).

## Run tests

```bash
npm test
```

Tests live in `test/voting.test.ts` and run with Vitest against the in-memory Compact runtime — no live Midnight network required. The test file must be named `*.test.ts` (not `*.tests.ts`) for Vitest to pick it up.

## Known issues

- `@vitejs/plugin-react` does not yet support Vite 8 — use `vite@"^7.0.0"` in `frontend/package.json` if you hit a peer dependency conflict on `npm install`
- The `api` package must be built (`npm run build`) before the frontend can resolve imports correctly in the browser — importing from the package name (`@voting-compact/api`) rather than a deep path (`/src/index.js`) ensures Vite resolves through `dist/`
