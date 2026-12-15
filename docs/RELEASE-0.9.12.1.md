# v0.9.12.1 — Responsive UI & Mobile Optimisation
Baseline: v0.9.12.0.
- Shared native modal PDF preview for practice billing and transaction reprints (including receipts). Copy flag retained. Mobile full-screen preview with open/download fallback.
- Animated NexHealth progress overlay for practice billing operations, invoice PDF retrieval, claim decisions and claim dashboard single/batch generation. In-flight guards and finally cleanup.
- Responsive panel, form, dashboard and table container CSS; sticky mobile menu; existing sidebar scrolling retained.
- Backend unchanged. 124/124 backend tests passed. Frontend build blocked by missing React dependencies; browser and live integration testing outstanding. Staff and pharmacy workflows not redesigned; pharmacy retains existing loader. No database or environment changes.
