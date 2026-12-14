# PayFast callback and responsive navigation

Baseline 0.9.11.3.1. Explicit PAYFAST_TRUSTED_PROXY_IPS comma-separated immediate proxy IPs enables trusted forwarded-chain processing; otherwise direct peer is used. Do not guess Render proxy addresses or trust arbitrary forwarding headers. Confirm ingress configuration with hosting provider before testing. Retire stale pending sandbox attempts; retirement is local only. Late verified callbacks and changed invoice balances are flagged for review, never allocated to ledger. Desktop sidebar scrolls independently; mobile menu collapses at 800px and closes on page selection. No live payments enabled.

Tests: 116/118 backend tests passed, including three PayFast tests; two existing VAT snapshot failures. Frontend build blocked by missing React dependencies; browser, Render ingress, actual sandbox and Neon testing outstanding.
