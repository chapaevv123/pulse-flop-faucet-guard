# Pulse FLOP Faucet Guard v0.2.0

Public Web tool: **https://chapaevv123.github.io/pulse-flop-faucet-guard/**. The owner approved publication, and the Pages deployment and synthetic public Edge smoke test passed on 12 December 2026.

- Added a static vanilla TypeScript/Vite browser analyzer with sequence editing, local file import, synthetic examples, clear/reset, accessible form labels, compact results, and sanitized exports.
- Reused the v0.1.0 classifier, reducer, and report module. CLI still accepts the same JSON array or `{ "observations": [...] }` format.
- Added shared strict JSON input parsing for duplicate keys, escaped key names, byte size, and nesting depth. The CLI rejects ambiguous outer JSON. Raw response ambiguity remains a conservative `DUPLICATE_JSON_KEY` classification.
- Added a production Pages base path, restrictive CSP, and owner-approved GitHub Actions deployment on `main`.
- Browser input remains local and transient. No faucet/RPC calls, signing, telemetry, wallet connection, or automatic retries were added.
- Independent-audit follow-up fixed six Web interaction defects: case-insensitive Retry-After preservation, in-place Save/Cancel editing, stale export and DOM invalidation, stale asynchronous file reads, and forbidden-transition error messaging. Imported route/status labels now use validated or fixed display values. The CI workflow builds Web assets as well as running the existing checks.

Limits: all observations must concern one claim; this is not authenticated by the tool. Server finality is a report, not independent canonical finality. The tool never marks funds spendable or releases a nonce.

Verification: 33/33 unit/regression tests and 13/13 local Edge E2E passed; core coverage was 98.34% lines, 98.04% branches, and 100% functions. Windows and Ubuntu CI passed on the corrected public build. The public site returned HTTP 200 for HTML, JS, and CSS; live synthetic desktop/mobile tests observed no console errors or post-load analyzer requests. These tests do not authenticate real faucet responses or prove a chain transfer.
