# Pulse FLOP Faucet Guard

## Web v0.2.0 (implemented locally; not published)

The browser app offers single-response and sequence analysis, local CLI-compatible JSON import, synthetic examples, and sanitized Markdown/JSON export. On a future approved GitHub Pages deployment it is intended for `https://chapaevv123.github.io/pulse-flop-faucet-guard/`. The public site has **not** been deployed in this work.

For a short end-user walkthrough, see [WEB_QUICK_START.md](WEB_QUICK_START.md). For the approval-gated publication steps, see [DEPLOYMENT_PLAN_V020.md](DEPLOYMENT_PLAN_V020.md).

```sh
npm ci
npm run web:dev
npm run web:build
npm run web:preview
npm run test:e2e
```

The E2E command starts and stops a local production preview. On Windows it uses installed Microsoft Edge through Playwright; on Linux install Playwright Chromium with `npx playwright install chromium` before running it.

Vite emits `web-dist/` with the repository Pages base path. The prepared Pages workflow builds an artifact by manual dispatch; its deployment job is explicitly disabled pending owner approval. The input stays in browser memory, with no application fetch, tracking, storage, or third-party assets. GitHub Pages would still receive ordinary site-loading HTTP requests. Exports include only allowlisted classification and state fields; review them before sharing. Do not paste credentials, signatures, private keys, or full HAR files. The tool cannot verify a response's authenticity, confirm that observations share an address and nonce, or independently establish a finalized chain transfer. The nonce remains locked and funds remain unspendable in all outputs.

The CLI and browser share strict JSON input parsing. Duplicate object keys, including escaped spellings, are rejected before `JSON.parse` can discard them. Limits are 1 MB per imported file, 100 observations, 64 levels of JSON depth, and 64 KB per raw response. Input errors never authorize retry or a new nonce.

The local audit trail for this Web version is in [REQUIREMENTS_MATRIX_V020.md](REQUIREMENTS_MATRIX_V020.md) and [FINAL_AUDIT_REPORT_V020.md](FINAL_AUDIT_REPORT_V020.md). The uniquely named review ZIP is generated locally and is not a published release.

An offline, read-only diagnostic tool for FLOP Testnet agent-claim responses. It classifies local JSON observations and produces a public-safe Markdown report. It never connects to a faucet or blockchain RPC, signs, submits, polls, chooses a new nonce, or retries.

This is an independent community project, not a FLOP Labs client or protocol authority.

## Install and run

Requires Node.js 22 or later. Development dependencies include TypeScript, Vite, Playwright, and Node type definitions.

```sh
npm ci
npm run check
node dist/src/cli.js examples/synthetic-sequence.json
node dist/src/cli.js examples/synthetic-sequence.json --markdown
```

On Windows PowerShell, paths with spaces work when quoted:

```powershell
node .\dist\src\cli.js '.\examples\synthetic-sequence.json' --markdown
```

Input is a JSON array or `{ "observations": [...] }`. Each observation may contain `route` (`claim` or `status`), `httpStatus`, a parsed `body` or `rawBody`, `headers`, and a `transportError` marker. Never include credentials in a file intended for publication. The CLI's output is allowlisted, but your **input file remains yours to protect**.
All observations in one file must describe the same `(address, nonce)` claim; this offline tool cannot authenticate that identity or bind separate files together.

```json
{
  "observations": [
    {
      "route": "claim",
      "httpStatus": 503,
      "body": { "reason": "faucet_busy", "action": "retry_later" },
      "headers": { "Retry-After": "22" }
    }
  ]
}
```

Exit codes: `0` for a completed classification (including an unknown outcome), `2` for invalid/unreadable input or CLI use, and `3` for a contradictory state transition. No exit code authorizes a claim.

## Interpretation

| Observation | Admission | Nonce disposition | Finality |
|---|---|---|---|
| 503 `faucet_busy`, explicit `queue: "busy"` and `action: "retry_later"` | Edge refusal indicated | Same nonce only after human review and wait | Unproven |
| 503 `faucet_busy`, missing/other `queue` | Origin unproven | Nonce may be consumed; human review | Unproven |
| 202 with a valid receipt | Pending | Retain nonce; handle receipt securely elsewhere | Unproven |
| 200 `included`/`finalized` with a valid transaction reference | Transfer reported by server | Retain nonce | **Still not independently verified** |
| 429 with Retry-After | Rate limited | Retain nonce pending review | Unproven |
| Lost response, invalid JSON, conflicting fields | Unknown | Retain nonce | Unproven |

An absent `queue` key in a **recorded snapshot** does not prove the original HTTP response lacked it; a client may have discarded that key. This tool has no independent receipt-status or chain-finality verifier. A missing explorer transfer is not proof of no pending claim. Retry-After is a minimum delay, never a promise of admission. `UNKNOWN` and `PENDING` never authorize a new nonce. The state reducer rejects a transfer report followed by refusal, and a pending receipt followed by a claimed pre-origin refusal.

The reducer keeps `unresolvedHistory` when an earlier claim response or transport result was unknown. A later `queue: "busy"` refusal classifies that later observation only; the aggregate stage remains `UNKNOWN` until the earlier outcome is independently reconciled. After a `TRANSFER_REPORTED` observation, a failed read-only status check retains that report and sets `lastCheckUnknown`; a contradictory later claim or explicit `transfer_failed` status remains an error. Neither state releases the nonce or makes funds spendable.

A refusal with unproven origin (`BUSY_QUEUE_NOT_RECORDED`) or a reported `transfer_failed` also leaves `unresolvedHistory` set: a later edge-busy response cannot establish what happened to the earlier attempt. A `429` from the receipt status route keeps an existing `PENDING` state and sets `lastCheckUnknown`. For `rawBody`, duplicate JSON object keys produce `DUPLICATE_JSON_KEY` and an unknown outcome; `JSON.parse` alone would silently retain the last value. The duplicate check scans JSON string tokens and object boundaries after JSON syntax validation, including escaped key names and nested objects. Parsed `body` input cannot reveal duplicate keys already discarded by the caller, so retain the original raw response when diagnosing this case.

For duplicate case-insensitive `Retry-After` headers, the classifier uses the longest valid interval and emits a warning. If any supplied delay is malformed, unsupported, or an HTTP-date that this offline tool cannot reliably interpret, `retryAfterSeconds` is `null` with a warning; a shorter body value is never substituted. This is an unknown wait duration requiring human review, not permission for an immediate retry. Known success and transfer fields on error responses, and refusal fields on success responses, are treated as contradictory. The tool does not assume unlisted fields are required by the service.

### Refill policy is live service data

The official Testnet `/limits` response observed on 11 December 2026 advertised `refillFlop: 10`, `refillSpendMultiplier: 2`, `minimumRefillSpendFlop: "0.425"`, `rolling24HourCapFlop: 1000`, and `rolloverRequiresSpend: true`. The minimum 10 FLOP is a nominal refill amount, not a guaranteed grant or a claim that every wallet is eligible. The multiplier and rolling cap are server policy inputs; a client cannot derive personal eligibility or admission from them alone. Check a fresh official `/limits` and `/chain` response before any owner-operated claim, and independently verify a previous miner-paid settlement and finalized payout. This offline tool does not fetch or evaluate live limits. A queue marked `accepting` is capacity telemetry, not a promise that a particular request will be accepted.

`serverFinality: "FINALIZED"` means only that the **server said** finalized. `independentlyFinalized` and `spendable` remain false for every output. Actual spendability requires a separate canonical finalized blockchain check by a trusted client.

The Markdown export does not include body text, `error`, `details`, `nextSteps`, signatures, receipt values, addresses, nonces, local paths or transaction hashes. It may include a strictly validated Cloudflare Ray ID for support correlation. Review the generated report before publishing.

## Design boundaries

- Pure classifier and reducer: no `fetch`, HTTP client, SDK dependency, clock or retry loop.
- No secret persistence. Input JSON is read once from a local file; the CLI does not rewrite it.
- Response and transition validation fails closed on malformed or contradictory data.
- No claim about FLOP's internal admission architecture is inferred from status codes alone.
- Test fixtures are synthetic; no live faucet requests or private Router logs are bundled.
- The official SDK has a claim transport and response model; this project serves the narrower offline diagnostic/reporting need.

## Primary sources

- [FLOP Testnet agent guide](https://flop.network/llms.txt), especially Testnet claim steps, async receipts, idempotency, and `faucet_busy` rules.
- [SDK v0.17.0 release note](https://github.com/flop-labs/network/blob/main/releases/sdk/v0.17.0.md) and [CLI v0.12.0 release note](https://github.com/flop-labs/network/blob/main/releases/cli/v0.12.0.md).
- [Issue #3265](https://github.com/flop-labs/network/issues/3265) on admission visibility; [#3379](https://github.com/flop-labs/network/issues/3379) on missing receipt/retry documentation; [#2131](https://github.com/flop-labs/network/issues/2131) on queued claims; [#1939](https://github.com/flop-labs/network/issues/1939) on older CLI retry guidance.

This project does not copy or depend on unpublished FLOP code. Recheck the official sources before applying any classification to a live claim; service rules can change.

## Verification and limits

The v0.1.0 source passes 29 synthetic tests on Windows and in an owner-reported independent Linux run. That review also checked 9,230 state transitions (8,118 accepted and 1,112 correctly blocked) against its chosen invariants, with no violations found. These checks cover the tested inputs and invariants; they do not prove every possible response sequence or independently verify a live payout. The tool remains offline and cannot authenticate a server response, establish nonce ownership across separate files, or replace canonical finalized-chain reconciliation.
