# GitHub publication draft — owner approval required

Repository: `chapaevv123/pulse-flop-faucet-guard`

Description: Offline, read-only diagnostics for FLOP Testnet faucet claims: conservative response classification, nonce-state tracking, and public-safe reports.

Topics: `flop-network`, `faucet`, `typescript`, `nodejs`, `testnet`, `offline-tool`, `diagnostics`, `open-source`

Release tag: `v0.1.0` (not created)

Release title: Pulse FLOP Faucet Guard v0.1.0

## Proposed GitHub Release text

Pulse FLOP Faucet Guard v0.1.0 is an independent, offline diagnostic tool for FLOP Testnet faucet claim observations. It reads local JSON and classifies explicit `queue: "busy"` responses, ambiguous refusals, rate limits, pending receipts, server-reported transfers, malformed responses, and lost HTTP outcomes. Its state machine keeps uncertain nonce history locked. The CLI can export an allowlisted Markdown report for operator discussion.

The tool never connects to a faucet or blockchain RPC, signs, submits, polls, or retries a claim. It does not verify canonical chain finality or mark funds spendable. Missing `queue` data and server-reported `finalized` status are treated conservatively. All bundled examples are synthetic.

Verification: 29/29 synthetic tests passed on Windows and in an owner-reported independent Linux run; classifier/state coverage was 97.86% lines, 98.17% branches, and 100% functions. The independent review also checked 9,230 state transitions against selected invariants with no violations found. `npm pack --dry-run` passed with 17 package files, and a targeted secret scan passed. These checks do not establish correctness for every possible input or a live faucet outcome.

Requires Node.js 22 or later for development. Source is MIT licensed. See the README for safe interpretation and [FLOP's Testnet agent guide](https://flop.network/llms.txt) for current protocol rules. Recheck official `/chain` and `/limits` separately before any owner-operated claim.

No repository, release, tag, push, or npm package has been published by this preparation step.
