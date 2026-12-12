# Pulse FLOP Faucet Guard instructions

- This is an offline diagnostic library and CLI. Never add signing, network requests, automatic retries, wallet or receipt persistence.
- Treat input JSON as untrusted and potentially secret. Public outputs use fixed enums and validated correlation IDs only; do not echo response bodies, addresses, nonces, signatures, receipt values, passwords, paths or arbitrary server text.
- An HTTP 202 receipt is pending. An HTTP 200 `included` or `finalized` claim is only a server report; this tool cannot verify a canonical finalized chain transfer. It never marks funds spendable.
- `queue` missing or unrecognized does not prove pre-origin refusal. Unknown and pending results keep the nonce. Retry-After restricts timing but does not guarantee admission.
- Tests use synthetic fixtures and local mocks only. No real faucet POST, blockchain transaction, keystore or Router protected journal belongs in this repository.
- Keep upstream FLOP protocol claims linked to published sources. Do not copy unpublished FLOP implementation code.
- Web input is processed in memory only. No fetch, RPC, analytics, storage APIs, wallet connect, remote scripts, or unsafe DOM HTML.
- The owner authorized v0.2.0 public GitHub Pages deployment on 12 December 2026. Keep deployment limited to the reviewed `main` branch and require successful CI and public smoke tests for subsequent changes. Community posting still requires separate approval.
