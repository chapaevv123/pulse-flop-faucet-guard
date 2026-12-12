# Pulse FLOP Faucet Guard Web v0.2.0 — final local audit report

Date: 2026-12-12. Status: **implemented and locally tested; ready for repeat independent audit**. Public deployment and release are not authorized. The complete initial Web request and six-defect follow-up are available in the conversation; see `REQUIREMENTS_MATRIX_V020.md` for item-by-item traceability.

## Recovered state and work completed

The repository remains on `main` with uncommitted Web v0.2.0 changes. The published `v0.1.0` tag still resolves to `add22db96bf7c2acc49749c209e07efb4c4dd45e`; current HEAD is the later documentation commit. The original Web implementation already contained the static Vite UI, shared classifier/state/report, CLI-compatible input, synthetic examples, local exports, Pages-base build, and five browser tests. The owner reported independent Linux validation of the first Web bundle: 33/33 unit/regression tests, 98.34% line / 98.04% branch / 100% function coverage, with independent browser E2E blocked by that environment.

The six follow-up defects were independently reproduced on the old production bundle: the saved `review-evidence/audit-red-e2e.log` records **6 FAIL / 6 PASS**, exit 1. The targeted fixes in `web/main.ts` and `index.html` preserve case-insensitive and conflicting Retry-After values, keep edits at the original position with Save/Cancel, invalidate stale exports and DOM results, prevent stale asynchronous imports from restoring data, and keep forbidden-transition errors visible. The shared classifier, state reducer, report module, and CLI were not changed for those six fixes.

During this recovery, a further output issue was found and fixed: imported arbitrary route/status values could appear in sequence labels. Labels now use fixed categories or validated numeric status values. A browser regression covers this case and HTTP 502. The CI workflow now includes the Web production build. README wording was corrected to describe the disabled deployment job and current dev dependencies. The earlier audit ZIP existed in the workspace under another name; it was not the uniquely named final artifact requested here. A requirements matrix, current evidence logs, production report, security report, and new bundle builder target have been added.

## Fresh local verification

| Command | Exit | Evidence |
|---|---:|---|
| `npm.cmd ci` | 0 | `review-evidence/final-npm-ci.log` |
| `npm.cmd run check` | 0 | `review-evidence/final-check.log` |
| `npm.cmd run web:build` | 0 | `review-evidence/final-web-build.log` |
| `npm.cmd run test:e2e` | 0 | `review-evidence/final-e2e.log` |
| `npm.cmd pack --dry-run --json` | 0 | `review-evidence/final-npm-pack.json` |
| `git diff --check` | 0 | `review-evidence/final-diff-check.log` |
| `npm.cmd ls --depth=0` | 0 | `review-evidence/final-dependencies.log` |
| `npm.cmd audit --offline --json` | 0, 0 cached findings | `review-evidence/final-npm-audit.json` |

Unit/regression: **33 PASS / 0 FAIL / 0 SKIP**. Core coverage: **98.34% lines, 98.04% branches, 100% functions**. Browser E2E: **13 PASS / 0 FAIL / 0 SKIP** on local Microsoft Edge against the built repository-path preview. The suite includes all six formerly failing scenarios, all eight examples, CLI-compatible file/drag-and-drop import, keyboard flow, mobile overflow, sanitized clipboard/download, XSS input, HTTP 502, and zero post-load requests including same-origin. Fresh screenshots are `e2e/desktop.png` and `e2e/mobile.png`.

## Security and deployment review

`review-evidence/final-security-scan.txt` records zero high-risk key/token/credential/mnemonic-assignment pattern matches across the source and documentation and zero `fetch`, browser storage, unsafe DOM, or eval API matches in production assets. Fixture hex values are synthetic repeated a/b characters. The browser CSP includes `connect-src 'none'`; rendering uses `textContent` for untrusted diagnostic labels. The application does not make faucet/RPC calls, sign, transact, automatically retry, connect a wallet, or persist input. All state outputs keep `nonceLocked=true`, `spendable=false`, and `independentFinality=NOT_VERIFIED`.

The Vite repository base path and `web-dist` asset references match the [Vite Pages guide](https://vite.dev/guide/static-deploy). The Pages workflow builds an artifact and contains a deliberately disabled deploy job with the permissions described by [GitHub Pages custom workflows](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages). The CI workflow now builds the Web app on its Windows and Ubuntu matrix. No remote workflow for this uncommitted tree and no public Pages URL were tested.

The analyzer cannot authenticate a supplied server response, bind observations to the same address/nonce, or verify canonical chain finality. An offline dependency audit uses cached data and cannot replace a current external advisory review. Pattern scanning cannot prove that an unknown owner secret is absent; the fixtures and packaged file allowlist were reviewed separately. GitHub Pages would receive ordinary HTTP requests when loading a future published site.

## Release decision and bundle

**GO for repeat independent audit** once the uniquely named ZIP passes its post-build CRC, manifest, path, and SHA-256 checks. **NO-GO for public publication** until the owner separately approves deployment and the repeat independent review is complete. No push, release, npm publication, Pages setting change, Router mutation, live faucet POST, signing, transaction, or nonce creation was performed.

The requested archive name is `PULSE_FLOP_WEB_V020_FINAL_AUDIT.zip`. A normal copy to the system-reported Desktop was attempted and blocked by `UnauthorizedAccessException`; the ZIP remains in the writable repository workspace. Its SHA-256 is reported outside the ZIP after creation because placing the archive's own hash inside it would be self-referential. `SHA256SUMS.txt` inside the ZIP covers every other member.
