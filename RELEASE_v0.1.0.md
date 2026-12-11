# Pulse FLOP Faucet Guard v0.1.0

Offline, read-only diagnostics for FLOP Testnet agent-claim HTTP observations. These are release notes for a local Git commit prepared for owner-approved GitHub publication. No remote repository, tag or npm package has been published.

## Included

- Pure response classifier and state reducer for explicit `queue: "busy"`, missing or unknown queue evidence, HTTP 429/503, async 202 receipts, reported 200 transfers, lost responses and malformed or contradictory data.
- Separate admission, nonce disposition and server-reported finality. A server `finalized` response is never represented as independently verified chain finality or spendable funds.
- Local JSON CLI with allowlisted public Markdown output, synthetic examples, MIT license and Windows/Linux CI.
- Documentation of the live refill policy fields (`refillFlop`, `refillSpendMultiplier`, `minimumRefillSpendFlop`, `rolling24HourCapFlop`, `rolloverRequiresSpend`) as service parameters, never an eligibility or admission promise.
- Independent-review hardening: conflicting transfer/refusal fields and invalid types become unknown; duplicate Retry-After values use the longest valid delay, while unsupported delays remain unknown. The reducer retains an unresolved earlier outcome and preserves a transfer report across a later status API outage.
- Follow-up audit hardening: unproven-origin and transfer-failed observations keep unresolved history across later edge-busy responses; duplicate keys in `rawBody` fail closed; a 429 receipt-status read preserves pending state and marks the check unknown.

## Boundaries

The tool has no network transport, wallet, signing, automatic retry, receipt persistence or canonical chain verifier. It never chooses a new nonce. Missing `queue` in a recorded snapshot does not prove the server omitted it. Queue availability does not guarantee acceptance. Check current official `/chain` and `/limits` separately before an owner-operated claim.

## Verification

The final owner-reported independent review verified the public review archive SHA-256 and 29/29 manifest entries. Its Linux run passed 29/29 tests with 97.86% classifier/state line coverage, 98.17% branch coverage and 100% function coverage; `npm pack` passed with 17 package files. A further 9,230 state transitions were checked against the auditor's selected invariants: 8,118 accepted and 1,112 correctly blocked, with no violations found. The targeted secret scan passed. These are bounded test results, not proof of every possible input or a live faucet outcome. The repository contains synthetic fixtures only.

GitHub publication, a `v0.1.0` tag, and any npm publication remain separate owner decisions. Review generated diagnostic Markdown before sharing it; no real claim transcript is included here.

Primary protocol source: https://flop.network/llms.txt. Live policy source: https://faucet.flop.network/limits.
