# Pulse FLOP Faucet Guard Web v0.2.0 — requirements matrix

This is the preserved pre-publication audit snapshot. Current remote CI, Pages deployment, and live browser verification are recorded in `PROJECT_STATUS.md` and `DEPLOYMENT_PLAN_V020.md`.

Source: the complete initial Web v0.2.0 request and the subsequent six-defect independent-audit request are available in this conversation. No section of those requests is missing. Results below describe the local audit tree at that time. `PASS` means a local test or command ran successfully; `REVIEWED` means source/configuration was inspected without a live public deployment; `PENDING` means owner action or a new independent audit was required then.

| ID | Requirement | Implementation / file | Test or evidence | Result / status |
|---|---|---|---|---|
| A01 | Work in existing repository; preserve changes | Existing tree; `git status` | Git status, branch, remote, log | `main`, existing changes preserved; REVIEWED |
| A02 | Keep v0.1.0 tag and Router untouched | No Git mutation or Router writes | `git rev-parse v0.1.0`; scope review | REVIEWED |
| A03 | Static TypeScript/Vite, no backend or paid service | `web/main.ts`, `vite.config.ts`, `package.json` | `web:build`, bundle scan | PASS |
| A04 | Vanilla TypeScript, reuse checked core | `web/main.ts` imports `src/report.ts`; classifier/reducer remain shared | CLI/Web parity unit test, E2E examples | PASS |
| A05 | Correct repository Pages base path | `vite.config.ts` | Production preview under `/pulse-flop-faucet-guard/` | PASS |
| A06 | One-link public access without install/registration/wallet | Static `web-dist/`, `index.html` | Local Edge preview; Pages not enabled | Local PASS; public URL PENDING |
| A07 | No faucet/RPC/API analysis calls | `web/main.ts`, core modules | Post-load request E2E; bundle scan | PASS |
| A08 | CLI keeps array and `{observations}` formats and exit behavior | `src/cli.ts`, `src/input.ts` | `test/cli.test.ts` | PASS |
| A09 | Strict outer and raw JSON; escaped duplicate keys | `src/input.ts`, `src/classifier.ts` | `test/input.test.ts`, `test/classifier.test.ts`, E2E | PASS |
| A10 | Preserve core protective state semantics | `src/state.ts` | State tests and invariant tests | PASS |
| B01 | Analyzer visible immediately | `index.html` | Desktop E2E screenshot | PASS |
| B02 | HTTP status and claim/status route inputs | `index.html`, `web/main.ts` | Single-response and 502 E2E | PASS |
| B03 | Retry-After and optional validated CF-Ray | `web/main.ts`, `src/classifier.ts` | Classifier tests; edit regression | PASS |
| B04 | Raw JSON body and Analyze response | `index.html`, `web/main.ts` | E2E malformed, duplicate, XSS, 502 | PASS |
| B05 | Add observation and sequence analysis | `web/main.ts` | Sequence E2E | PASS |
| B06 | Load example and Clear/Reset | `web/examples.ts`, `web/main.ts` | Examples and Reset E2E | PASS |
| B07 | CLI-compatible JSON file picker and drag/drop | `src/input.ts`, `web/main.ts` | File and drag/drop E2E | PASS |
| B08 | Edit, Save/Cancel, remove individual rows | `web/main.ts`, `index.html` | Audit regression E2E | PASS |
| B09 | Preserve chronological order and imported fields | `web/main.ts` | Edit-position E2E; source review | PASS |
| B10 | Warn that observations must belong to one claim | `index.html` | Markup/desktop/mobile review | REVIEWED |
| B11 | Classification, admission, queue, nonce disposition | `src/classifier.ts`, `web/main.ts` | Classifier tests; E2E metrics | PASS |
| B12 | Retry, pending, unknown-history, last-check state | `src/state.ts`, `web/main.ts` | State tests; mobile E2E | PASS |
| B13 | Server vs independent finality and aggregate claim stage | `src/state.ts`, `web/main.ts` | Invariant tests; examples E2E | PASS |
| B14 | Safe next action in plain English | `web/main.ts` | E2E metrics and screenshot | PASS |
| B15 | Copy Markdown and safe JSON; download report | `src/report.ts`, `web/main.ts` | Clipboard/download E2E | PASS |
| B16 | Export only current successful analysis | `web/main.ts` | Stale-export and forbidden-import E2E | PASS |
| B17 | Eight synthetic examples use real core | `web/examples.ts` | All-examples E2E | PASS |
| B18 | Explain 503 busy vs unknown, Retry-After, receipts, finality, nonce | `index.html`, `web/main.ts` | UI content review | REVIEWED |
| B19 | Compact DevTools instructions; no credential/HAR request | `index.html` | UI content review | REVIEWED |
| B20 | Graphite/turquoise responsive design | `web/style.css` | Desktop/mobile Edge screenshots; overflow E2E | PASS |
| B21 | English default, labels, keyboard, disabled states, feedback | `index.html`, `web/main.ts` | Keyboard/file chooser and copy E2E | PASS |
| B22 | GitHub, MIT, official FLOP links, version, independence notice | `index.html`, `LICENSE` | Markup review | REVIEWED |
| C01 | HTTP 503 busy explicit/missing/other queue | `src/classifier.ts` | Classifier tests, examples E2E | PASS |
| C02 | HTTP 429 rate limit and conservative timing | `src/classifier.ts` | Classifier tests, examples E2E | PASS |
| C03 | HTTP 502 transfer failure and contradiction | `src/classifier.ts` | Unit tests, 502 E2E | PASS |
| C04 | HTTP 202 receipt remains pending | `src/classifier.ts`, `src/state.ts` | Unit tests, examples E2E | PASS |
| C05 | HTTP 200 included/finalized is server report only | `src/classifier.ts`, `src/state.ts` | Unit tests, examples E2E | PASS |
| C06 | Lost response and unknown prior history retain nonce | `src/state.ts` | State tests, examples E2E | PASS |
| C07 | Contradictory transitions fail closed | `src/state.ts` | State tests, forbidden-import E2E | PASS |
| C08 | `nonceLocked=true`, `spendable=false`, independent finality NOT_VERIFIED | `src/state.ts` | Invariant unit tests, metrics E2E | PASS |
| C09 | No automatic retry, signing, transaction or new nonce | Core/Web source | Static scan and tests | REVIEWED |
| D01 | Process user input locally; no analytics or storage | `web/main.ts`, `index.html` | Bundle scan, post-load network E2E | PASS |
| D02 | No outgoing requests after static load, including same-origin | Production assets | Post-load request E2E | PASS in local Edge |
| D03 | No external CDN, fonts or scripts | `index.html`, `web-dist/` | Production asset inspection | REVIEWED |
| D04 | CSP `connect-src 'none'` and restrictive directives | `index.html`, `web-dist/index.html` | Production asset inspection | PASS |
| D05 | No user data in URL or browser storage | `web/main.ts` | Source/bundle scan | REVIEWED |
| D06 | No raw input in logs; no unsafe `innerHTML` | `web/main.ts` | Source/bundle scan, XSS E2E | PASS |
| D07 | Allowlisted report; no raw receipt/signature/address/nonce | `src/report.ts`, `src/classifier.ts` | CLI, clipboard, XSS and secret E2E | PASS |
| D08 | Fixed public labels for malformed imported route/status | `web/main.ts` | Untrusted-label E2E | PASS |
| D09 | File ≤1 MB, raw response ≤64 KB, ≤100 rows, depth ≤64 | `src/input.ts`, `web/main.ts` | Input tests and oversized E2E | PASS |
| D10 | Malformed/deep/duplicate JSON handled conservatively | `src/input.ts`, `src/classifier.ts` | Unit and browser tests | PASS |
| D11 | Fixture data synthetic; no protected Router data | `examples/`, `web/examples.ts`, tests | Secret scan, source review | REVIEWED; unknown owner values cannot be independently matched |
| D12 | Ordinary Pages loading requests not described as anonymity | `README.md` | Documentation review | REVIEWED |
| E01 | Red run for six audit findings | `review-evidence/audit-red-e2e.log` | Saved production-bundle run | 6 FAIL / 6 PASS; evidence retained |
| E02 | Case-insensitive/conflicting Retry-After survives edit | `web/main.ts` | `e2e/audit-regressions.spec.ts` | PASS |
| E03 | Edit retains position/fields; Save/Cancel | `web/main.ts`, `index.html` | Audit E2E | PASS |
| E04 | Mutation invalidates old analysis/export | `web/main.ts` | Audit E2E | PASS |
| E05 | Reset/error clears result DOM and badge | `web/main.ts` | Audit E2E | PASS |
| E06 | Async file generation guard, newest load wins | `web/main.ts` | Audit E2E | PASS |
| E07 | Forbidden transition message not overwritten | `web/main.ts` | Audit E2E | PASS |
| E08 | `npm ci`, unit/coverage/typecheck, production build | `package.json`, `tsconfig*.json` | Fresh command logs | PASS |
| E09 | Browser E2E on desktop/mobile Edge, screenshots | `e2e/`, `playwright.config.ts` | Fresh E2E log and PNGs | PASS local; independent browser test PENDING |
| E10 | CLI/Web parity and safe pack | Shared core; `package.json` | CLI parity test; pack dry-run | PASS |
| E11 | GitHub CI on Windows/Ubuntu | `.github/workflows/ci.yml` | Workflow review; no remote run for this tree | REVIEWED; remote run PENDING |
| E12 | Pages artifact, permissions, disabled deployment | `.github/workflows/pages.yml` | Workflow review | REVIEWED; public deploy PENDING |
| E13 | README, CLI guide, MIT, release notes | `README.md`, `LICENSE`, `RELEASE_v0.2.0.md` | Documentation review | REVIEWED |
| E14 | Public URL reachable after deployment | GitHub Pages | Not deployed by instruction | PENDING |
| E15 | No push/release/Pages enable/npm publish/Router mutation | Repository state | Git and scope review | REVIEWED |
| E16 | P0 faucet/paid inference priority | External owner operations | No action in this repository | Outside product verification |
| E17 | New final audit ZIP, manifest, CRC, SHA, Desktop attempt | `tools/build_review_archive.py`, evidence | Final archive verification and copy attempt | PASS in workspace; Desktop copy BLOCKED by permission |

The matrix distinguishes local testing from remote CI and public deployment. It does not claim that the tool authenticates server observations, binds files to one `(address, nonce)`, or verifies canonical blockchain finality.
