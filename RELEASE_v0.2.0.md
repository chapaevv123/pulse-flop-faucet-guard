# v0.2.0 release notes — draft

Status: implemented and locally tested; not independently verified as a final release or publicly deployed. This document is a draft for owner review.

- Added a static vanilla TypeScript/Vite browser analyzer with sequence editing, local file import, synthetic examples, clear/reset, accessible form labels, compact results, and sanitized exports.
- Reused the v0.1.0 classifier, reducer, and report module. CLI still accepts the same JSON array or `{ "observations": [...] }` format.
- Added shared strict JSON input parsing for duplicate keys, escaped key names, byte size, and nesting depth. The CLI rejects ambiguous outer JSON. Raw response ambiguity remains a conservative `DUPLICATE_JSON_KEY` classification.
- Added a production Pages base path, restrictive CSP, and build-only GitHub Actions artifact workflow. Deployment remains withheld pending separate owner authorization.
- Browser input remains local and transient. No faucet/RPC calls, signing, telemetry, wallet connection, or automatic retries were added.
- Independent-audit follow-up fixed six Web interaction defects: case-insensitive Retry-After preservation, in-place Save/Cancel editing, stale export and DOM invalidation, stale asynchronous file reads, and forbidden-transition error messaging. Imported route/status labels now use validated or fixed display values. The CI workflow builds Web assets as well as running the existing checks.

Limits: all observations must concern one claim; this is not authenticated by the tool. Server finality is a report, not independent canonical finality. The tool never marks funds spendable or releases a nonce.
