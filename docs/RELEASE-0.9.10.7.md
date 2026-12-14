# v0.9.10.7 - Electronic switching simulation

Practice owners can open a generated claim in Claims Dashboard and explicitly confirm local simulation. The authenticated operations transaction verifies ownership, provider verification, current EDI method, draft checksum and claim validation including credits. A SIM reference and audit entry are persisted on the claim; repeated simulation reuses the reference. The claim remains generated, not submitted. No external requests, passwords or endpoint URLs are used. No financial changes or schema migrations.

Only SwitchOn experimental drafts are supported. Healthbridge and Quant remain configuration-only. Live transmission, certified file formats, transport adapters, acknowledgements, retries and reconciliation require official vendor specifications and sandbox access. Use fictional records only. Older drafts without checksums cannot be simulated. No batch simulation.

Verification: 101/103 backend tests pass, including two new simulation tests; two existing VAT snapshot tests fail. Production build blocked by missing React dependencies; browser and live PostgreSQL testing not performed.
