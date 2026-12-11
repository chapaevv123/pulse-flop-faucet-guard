# Community introduction

**Pulse FLOP Faucet Guard** is a small, offline TypeScript tool for interpreting FLOP Testnet faucet claim observations. It classifies `503 faucet_busy` with explicit `queue: "busy"` separately from responses where the queue disposition is absent or unknown. It also handles `429`, asynchronous `202` receipts, reported `200` transfers, lost responses, malformed JSON and contradictory fields. A pure state reducer keeps uncertain and pending nonce outcomes locked. The CLI accepts a local JSON file and produces a public-safe Markdown diagnostic report with receipt values, signatures, wallet identifiers, raw response text and local paths omitted.

The tool never contacts a faucet or RPC, signs, retries or submits a claim. A server response marked `finalized` is still only a server report; spendability needs separate canonical chain verification. Live `/limits` values, including the 2× refill spend multiplier and 1,000 FLOP rolling cap observed on 11 December 2026, are policy inputs rather than a guarantee of admission. The repository includes synthetic fixtures, MIT licensing and Windows/Linux CI. It is an independent community project. Its local v0.1.0 release has passed owner-reported independent review and remains unpublished pending owner approval.

Source references: https://flop.network/llms.txt and https://faucet.flop.network/limits.
