# v0.9.12.3 - Live Payment Gateway Readiness
Baseline v0.9.12.2. Live adapter preparation only: separate merchant credentials, production opt-in checks, distinct references and verified-payment review records. Live checkout and callback HTTP routes remain intentionally disabled; no automatic allocation or renewal. Do not configure live credentials or enable live mode yet. Sandbox remains supported. Real merchant, ingress and settlement testing are required.

Payment loaders: Transactions allocation, administrator licence transactions, staff records, pharmacy sales/payments, practice billing payments, claims reconciliation and licence checkout requests. In-flight guards and finally cleanup; these are UI guards, not universal server idempotency. Existing document previews retained.

Verification: npm test 128/128 passed; frontend build blocked by missing React dependencies. Browser, Neon and PayFast end-to-end testing outstanding. No new database tables or required environment variables.
