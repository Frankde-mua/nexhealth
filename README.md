# NexHealth v0.6 Cloud Edition (development)

Uses Neon PostgreSQL and a single Render web service serving both React and API, avoiding cross-site session cookies. Existing v0.5 business logic is retained. Database stores the existing application state as a JSONB document with transactional row locking; normalized tables are future work.

1. Create a Neon project and copy its pooled connection string with sslmode=require.
2. Push this folder to a private GitHub repository (never commit .env or data).
3. In Render create a Node Web Service from the repository. Root directory blank. Build: `npm install --include=dev && npm run build`. Start: `npm run server`. Health check: `/health`. Or use render.yaml as a Blueprint.
4. Set NODE_ENV=production, DATABASE_URL (Neon URL), ADMIN_PASSWORD (at least 12 characters), OPENAI_API_KEY (optional), APP_URL (exact Render HTTPS origin, no trailing slash; defaults to RENDER_EXTERNAL_URL). Do not set PORT manually on Render.
5. Deploy and open the Render URL. Initial admin: admin@nexhealth.local. Password only seeds an empty database.
6. For local use copy .env.example to .env, configure DATABASE_URL, npm install, npm run server, then npm run dev in another terminal.

Existing SQLite records are NOT automatically imported. Keep your old database backup. For a new empty Neon database only, the optional import script can be run locally before the first backend startup. It imports the legacy state and clears sessions. Do not use real patient data until security and POPIA review. Free Render services may sleep; continuous monitoring needs an always-on service.

Verification: five existing business-logic tests pass; live Neon, Render deployment and frontend build are not verified. No lockfile is included.

## v0.7 consultations
Upgrade source files in the existing repository; retain Render environment variables and Neon database. Back up the database first. New consultation records are added lazily to the existing JSONB state; no destructive migration. Verified practice accounts have a Consultations menu. Schedule, record notes, record consent attestations and close appointments. No video service, clinical AI, legal consent validation or prescribing is included. Practice account is the current access boundary, not individual clinician credentials. Use fictional data only.

TypeScript config now includes DOM.Iterable for FormData iteration. Run `npm install`, `npm test`, `npm run typecheck`, `npm run build`. If type checking still fails, report exact errors; existing development workaround is `npm install --include=dev && npx vite build` on Render. Keep `npm run server` as start command. Live Neon and frontend compilation have not been verified for this release.

## v0.7.1 clinical scribe prototype
Use fictional data only. Set RECORDING_KEY to a persistent random 32-byte hex key (generate locally with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`). Keep it secret and backed up; losing it makes audio unreadable. Set CLINICAL_AI_ENABLED=true only for approved synthetic testing, and configure OPENAI_API_KEY. Existing Render build/start commands remain unchanged. Start a consultation, attest explicit audio-recording-and-ai consent, record microphone audio, stop, then save and generate draft. Audio is encrypted with AES-256-GCM in a separate PostgreSQL table; transcript and draft remain in existing practice-private state. Max upload 20 MiB. Processing is synchronous; no live transcription, video capture, speaker separation, retention/deletion workflow or automatic diagnosis approval. Failed AI processing does not save audio; retry while the page remains open. Enter reviewed assessment and plan manually before completion. ICD-10 lookup uses supplied July 2014 reference, not current validated codes. No real patient data until clinical, privacy, retention, security and provider-processing review is complete.

## v0.7.2 diagnostic support
After recording, generate a structured diagnostic draft from the transcript and current clinical notes. Review supporting and contrary evidence, uncertainty, missing findings, red flags and proposed investigations. Select a historical ICD-10 reference code and enter your own assessment and plan; confirmation appends clinical notes and an audit entry. Existing environment variables apply. The 2014 code catalog must be verified against current standards. Use fictional data only. No autonomous diagnosis or prescribing. Keep the bundled data/icd10-2014.json tracked in Git (the ignore rules now allow this file). Render build: npm install --include=dev && npx vite build (previously verified by user); start: npm run server. Back up database and encryption key before upgrading.

## v0.7.2.1 PostgreSQL migration
Back up Neon and stop old application instances before deploying. Startup migrates existing patients and consultations from state JSONB into dedicated tables in one transaction; do not roll back to old code against the migrated database. Restore a backup for rollback. The full supplied July 2014 catalogue (40,546 unique rows, including inactive and non-primary entries) is seeded into icd10_codes, retaining all original fields in source_row. Clinical search and confirmation use active primary codes from PostgreSQL. Patient and consultation nested details remain JSONB within their own rows. Existing recordings and network state are retained. Commit data/icd10-full-2014.json (reference data only). No new environment variables. Use existing working Render build command. No live database migration test performed. Use fictional data only.

## v0.7.2.2 catalogue management
Verified practices and admins can submit missing codes; admins approve or reject, edit descriptions, activate or deactivate. New codes are stored without dots, and duplicate checks ignore dots. Official reference and reason required. New tables icd10_submissions and icd10_audit are created automatically. No new environment variables. Back up Neon and test on a separate branch before deploying. Bulk import of new files, age/gender metadata entry, and audit browsing UI are not implemented. Existing seed import is unchanged. Use the working Render build command npm install --include=dev && npx vite build. Fictional data only until validation.

## v0.8.0 — practice operations
Back up Neon and test on a separate branch before deployment. Startup creates prescriptions, invoices and inventory tables with owner and JSONB payload; existing data and branding remain. New practice-only pages support consultation-linked prescription drafts, clinician review attestation (not a legal signature), cancellation, ZAR billing records and manual payment recording, batch stock registration and audited adjustments. No automatic prescribing, dispensing, payment processing, pharmacy transmission, or automatic donation-to-stock reconciliation. No formal tax invoice or medical aid claims. Existing video functionality remains experimental. Database isolation is application-level; all records are loaded internally and written in shared transactions. No production patient data until security, clinical and regulatory validation. Run npm install, npm test, npm run typecheck and npx vite build. Render build: npm install --include=dev && npx vite build; start: npm run server. No new environment variables. Backend unit tests and syntax checks passed; live database, frontend and video not verified.

## v0.8.1
Reviewed prescription records can create linked donation/purchase requests or record actual lawful handover from matching local stock. The requested quantity reserves prescription capacity; external verified handover is logged without adding stock (avoids double counting). Linked prescriptions cannot be cancelled until a reconciliation workflow is built. This is not legal prescription signing or authorization to dispense. Stock movements and AI administrative reports have dedicated PostgreSQL tables. Video invitation hashes and signalling are persisted in state JSONB; raw invitation keys and live media remain transient. Expired rooms are pruned on video activity. Login throttling is still in memory. Existing JSONB state stores accounts, sessions, requests, offers, events and monitoring. No browser storage is the authoritative record. Unsubmitted recordings and forms remain temporary; full video recording is not implemented. Database and frontend integration tests are outstanding. Back up Neon and test on a separate branch before upgrading. Keep existing Render build command and secrets. Use fictional data only.

## v0.9 Africa Edition (partial release)
Back up Neon and test on a branch. Existing Render build/start settings remain unchanged. Regional settings are per provider; 54 country codes and associated currencies are included. New invoices snapshot currency; legacy invoices default to ZAR. Amounts use fixed hundredths, not currency-specific ISO minor units. Purchase quotes remain ZAR. Demo payments are internal simulations only and never credit actual invoice balances. PayFast sandbox integration, currency conversion, translations, regional tax and mobile money are not implemented. Hourly deterministic monitoring records low stock (5 units or fewer), expired stock and donation gaps in PostgreSQL; no outbound messages or automatic AI calls. New tables: organisation_settings, payment_transactions, payment_events, automation_runs, notifications. No new environment variables. Frontend and live database integration not verified. Use fictional data only.

## v0.9.0.1 maintenance and billing
Practice sidebar Maintenance opens tariff and ICD-10 tables with pagination, search, create/edit/deactivate and CSV import preview. CSV columns: code,description,fee (fee optional, decimal in practice currency). Import commits individual rows; duplicates are rejected. Excel users must export CSV first. Tariff source has 9,208 rows, 6,374 distinct code/description pairs, 6,086 distinct codes; conflicting descriptions retained separately. No supplied fees. ICD-10 table uses historical July 2014 seed; practice changes are local, not official validation and not linked to clinical diagnosis confirmation. Maintenance overrides and audit history persist in existing PostgreSQL state JSONB; default tariff catalogue is bundled, not a separate SQL table. Existing invoice payloads remain compatible. New invoice lines snapshot descriptions and amounts. No PayFast changes. Test with fictional data. Render build: npm install --include=dev && npx vite build; start: npm run server. Back up database and repository first.

## v0.9.0.2 billing layout and PDF
Compact invoice grid with modal tariff/ICD lookup, selectable rows, duplicate/delete, dates, materials, narrative and line discounts. Horizontal scrolling preserves readable column widths on small screens. Materials is descriptive only (no stock movement). PDFKit generates a downloadable invoice from saved database data via an authenticated practice-only endpoint. Existing invoices can be downloaded again. PDFs are regenerated, not stored as binary files. Standard PDF fonts have limited non-Latin coverage. No tax calculation added. Run npm install to obtain PDFKit, then npm test and npm run build. Browser, PDF rendering and live database testing required before deployment.

## v0.9.0.5
Stop recording automatically uploads audio and requests clinical and structured drafts. Confirm diagnosis and plan, then select patient and consultation in Billing, review source draft and enter confirmed performed procedures one per line. Exact unique tariff descriptions prefill fees; unmatched or ambiguous lines require manual selection. Linked invoices reject duplicates. Existing AI configuration required. Browser and live API testing pending.

## v0.9.0.7 initial medication agent
Regional settings nested under practice Maintenance. Separate fulfilment page removed for practices; existing offer transitions retained. Configure monitoring in AI Medication Manager. The minute-based rules monitor unexpired stock across batches; approve shortage requests with an authorised prescription reference. Replenishment receipt requires full offer quantity confirmation and updates inventory atomically. Policies and alerts persist in PostgreSQL state JSONB. Existing AI summary remains optional. No external courier integration, autonomous supplier follow-up, quotation comparison, or payment automation is implemented. Partial receipts within one offer are not supported. Browser and live database testing required.

### v0.9.1.0
Inventory receipt and collapsible batch adjustments above medicine catalogue; responsive layout, stock summary, monitoring dialog and catalogue refresh after stock changes. No database schema changes.

## v0.9.1.1
Compact consultation billing, medicine lookup dialog and local loading indicators. Medicine selection fills Materials; source fees are not automatically applied to invoice fees.
v0.9.1.2: manual receipt modal, private medicine creation, shared lookup, stock movement history. Existing full-offer verified replenishment receipt retained. Partial receipt within one offer and dedicated edit/issue modals pending.

### 0.9.1.3
Partial replenishment receipts use expected received quantity to reject stale submissions. Stock issue and adjustment dialogs record batch balances; historical movements without balances remain unknown. Edit is restricted to practice-created medicines. Full frontend and live database validation require installed dependencies and a test database.

### v0.9.1.5
Embedded SVG sidebar icons and shared animated NexHealth loading component for startup, authentication, existing inline loading states, clinical draft processing and regional settings. Reduced-motion preference supported. No database changes. Cached page navigation remains immediate; no artificial delay. Full browser verification requires installed frontend dependencies.

## v0.9.2.0 — Pharmacy inventory
Verified pharmacies can access their own inventory, receive and issue stock, adjust batches and view movement history. Stock and custom medicine entries remain scoped to the registered provider ID; new providers start with no stock. The central medicine catalogue remains a read-only reference, not shared stock. Organisation-specific cost and selling prices are stored in the new medicine_prices table, created automatically at startup. Existing practice workflows are retained. Supplier management, sales, reservations, notifications and AI pharmacy monitoring are deferred. This release does not implement multi-user organisation membership or independent physical databases. Live PostgreSQL and browser testing are required before production use.

### v0.9.2.1
Pharmacy request notifications use five-second polling, durable request history and tenant-specific read receipts. Existing verified pharmacies see historical requests; new approvals see requests since approval. Preferences are session-only. No email delivery.

### v0.9.2.2 Supplier Management
Verified pharmacies have Suppliers and Supplier orders pages. Orders are single-medicine drafts, manually placed, partially or fully received, or cancelled. Physical receipt requires invoice reference, batch, expiry and quantity. Receipt and stock movement are committed together using the existing transaction. Supplier and order records are owner-scoped and persisted in automatically created PostgreSQL tables. No supplier email transmission, payments or accounting integration. Offline pharmacy notifications remain deferred. Backend tests and TSX syntax checked; full frontend build and live database/browser verification pending.

## v0.9.2.3
Pharmacy sales: customer records, multi-line batch sales, configured selling prices, manual payments, PDF invoices and unpaid full financial credits. No automatic restocking or paid refunds. Verify dispensing authorisation and tax compliance before live use.

### v0.9.2.4 — Network stock fulfilment
Offers must match an owned batch by medicine description, strength, batch and expiry. Acceptance reserves stock; dispatch requires confirmation and deducts it. Undispatched offers may be cancelled. Sales, issues and adjustments respect reservations. Non-prescription-linked new network deliveries use confirmed partial inventory receipts; linked prescriptions retain the external handover workflow. Existing accepted offers without batch linkage require cancellation and re-offer before dispatch; already dispatched legacy deliveries need reconciliation. No email delivery added. Test in a staging database before production.

## v0.9.2.5 Pharmacy AI Medication Manager
Rule-based pharmacy stock monitoring, 30-day expiry warnings and incoming request matching exclude reserved and expired stock. No automatic orders or dispatch. Configure thresholds in Inventory. Offline email remains deferred.

### v0.9.2.6 Pharmacy reports and stocktaking
Verified pharmacies can record batch counts, approve or cancel pending counts, and export reports as CSV. Approval checks stock changes and reservations; existing expired-stock adjustment restrictions apply. Stocktakes persist in a new PostgreSQL table. Current valuation uses current configured costs; sales profit uses cost captured at sale time (older sales without costs show Not recorded). Date filters apply to sales, supplier orders, network offers (request creation date), and movements, not current stock. No independent second approver is enforced. No email changes.

## v0.9.3.0 - System integration and stabilisation
- Added cross-module backend regression tests for purchase notifications, tenant isolation, reservation protection, sales, stocktaking, dispatch, partial receipts and reporting.
- Reject malformed password hashes, impossible report dates and expired batches at dispatch.
- No schema or environment changes. Offline email remains deferred.
- Verification: 39 backend tests passed; TSX transpilation syntax and server syntax passed. Full frontend build blocked by unavailable dependencies in build environment. Live PostgreSQL and browser tests not performed.
- Before production: run npm install, npm test, npm run build; use a separate staging database and fictional records to test registration, approval, both provider roles, notification filters, supplier receipts, sales/PDFs, donation and purchase dispatch/receipt, stocktake, reports, logout and reload persistence. Verify clinical consent, recording and billing separately. Back up the database before deployment. This is not a production security or regulatory certification.

## v0.9.3.1 - Financial reporting presentation
Currency values are displayed in major units, with CSV exports in decimal major units and explicit currency. Reports now use summary cards, report tabs, status labels and ten-row pagination. Sales cost, outstanding and margin are derived from existing recorded amounts. No database migration or VAT changes. Stock valuation remains current; missing costs are not inferred.

### v0.9.3.2 VAT and reporting
Regional settings store VAT rate, price basis and registration number. VAT is enabled only with a registration number. Costs are assumed VAT-exclusive for profit calculations. Historical invoices are not rewritten. Pharmacy financial reports use recorded invoice, payment and credit dates; input VAT is not captured and is shown as unknown. Practice invoices also snapshot VAT, but the new report tabs are pharmacy-only. Review tax treatment before production use. Frontend build requires npm dependencies.

## v0.9.3.3 - AI Clinical & Demo Readiness Edition
Adds editable patient demographics, medical aid, clinical history and emergency contacts in the existing patient JSONB payload (no destructive schema migration). Existing patient IDs and records are retained. Recording now stops for explicit upload or discard. Practitioner-reviewed assessment and plan are stored with the AI draft approval audit. Existing ICD-10 review, billing and VAT modules are retained. Use fictional demo data only. Configure fresh server-side OPENAI_API_KEY, CLINICAL_AI_ENABLED=true and a stable 32-byte hex RECORDING_KEY (do not replace an existing recording key). Back up Neon before deployment. No live database or AI calls were tested. Run npm install --include=dev && npm run build before deployment.

### Database-backed patient accounts
Startup adds `patients.account_number` and `patient_account_counters`. Existing JSON account numbers and historical counter high-water marks are retained. New accounts are allocated using an atomic PostgreSQL per-owner counter inside the registration transaction, and stored in both the dedicated column and compatibility JSON payload. The column is NOT NULL and unique per owner. Back up Neon before deployment. Live migration requires testing on a staging database.

### Family account update
Linked guardian/dependant profiles inherit the account holder's backend-generated account number. Member 00 is the holder; linked profiles use 01 onward. Startup migration backfills linked profiles and persists them in patient_family_members as well as the existing patient payload. Linked profiles remain nested clinical relationship records, not independently billable patients. Existing clinical and invoice references are unchanged. Back up Neon before deployment.

### v0.9.3.4 family billing (partial release)
Billing selects a linked recipient, with server-validated family identity persisted in the existing invoice JSONB payload. Payments remain invoice-specific. PDF and report data include account/member identifiers. Billing displays per-member balances by currency. Independent family clinical encounters, prescriptions, credit notes, consolidated statements and report UI columns are not included. Live PostgreSQL and frontend build require deployment validation.

## v0.9.3.6 partial clinical update
Family member consultation selection, identity persistence, prescription linkage and consultation invoice matching. Existing regional invoice VAT retained; system-wide VAT audit, minor guardian consent for linked members, and frontend build verification remain outstanding. Not production validated.

## v0.9.3.7 prescription preview
Explicit family member selection, consultation identity validation, backend UUID prescription reference persisted in existing JSONB. Existing internal draft/review workflow retained. PDF, repeats, automated billing and full VAT integration not implemented.

## v0.9.3.8 preview
Practice invoice partial/full credits and manual completed refund recording. Original VAT allocation; no payment gateway transfer. Pharmacy workflow unchanged. Separate credit note PDF and live integration not verified.

## v0.9.3.9 preview
Billing includes an on-demand consolidated family statement, grouped by stored currency. Historical payment discrepancies are shown as undated reconciliation entries. No new database schema. PDF/CSV and date filtering not included.

## v0.9.4.0 – System Stabilisation & Financial Reconciliation (preview)
Read-only authenticated GET `/api/reconciliation` returns provider-owned invoice totals grouped by currency and discrepancy codes. Practice invoices and pharmacy sales are supported. Invalid amount records are flagged and excluded from totals; review issues before relying on totals. No automatic repairs or migrations. Historical partial credits without tax snapshots are reported as unknown VAT rather than reversing the full invoice. Undated records are excluded from dated reports and flagged by reconciliation. New pharmacy full credits preserve original tax amounts. 57 automated tests passed; frontend build blocked by missing React dependencies. Live database not tested. Reconciliation UI, input VAT, full tax classifications and clinical consent work remain outstanding.

### v0.9.4.1 financial reporting preview
Financial reports menu for practices and pharmacies; date-filtered invoice, payment, credit, refund, daybook and turnover reports, output VAT summary, reconciliation issue list, family statement exports. CSV and PDF endpoints use stored amounts. Reconciliation is all-history; date-filtered statements exclude undated entries and retain warnings. VAT report is output only, not a complete VAT return. Native XLSX, full input VAT, debtor ageing, inventory valuation, individual document exports and clinical safety remain outstanding. PDF rendering and frontend compilation require installed dependencies; live database not tested.

## v0.9.4.2 safety preview
- Recording/AI consent requires a valid DOB and explicit attestation; legacy grants must be renewed. Archived/revoked guardians cannot authorise recording. Under-18 self-consent is conservatively disabled for recording only; linked minor members cannot record until a member-specific authority workflow exists. This is a product restriction, not a statement of South African legal consent age.
- One-hour absolute lifetime for newly issued sessions; existing sessions retain their expiry. Security headers apply globally; JSON and origin checks now cover PATCH as well as POST and other mutation methods. Production HSTS requires HTTPS deployment.
- Clinical AI remains opt-in by environment and requires practitioner review. This preview is not POPIA certification. Use fictional data pending independent privacy/security review, operator agreements, cross-border processing assessment, retention/deletion policy, incident response, individual staff accounts, MFA and penetration testing. No live database changes performed.

## v0.9.4.3 clinical and financial preview
Prescription review rechecks active recipient and requires explicit allergy review when recorded allergies exist. This is manual review, not drug interaction screening. Financial reports add current outstanding/refund balances with existing CSV/PDF export; clear date filters for this snapshot. No database migration. 64 backend tests passed; frontend build blocked by missing React dependencies. Live database and PDF rendering not tested. Full clinical and financial completion remains pending.

### 0.9.4.4 staff preview
Verified provider owners can create, disable, enable and change permissions for staff. Restricted staff have no clinical access; finance staff can read aggregate turnover only. Changes revoke sessions and are recorded in state.staffAudit. Staff are not full practitioners; MFA, password reset, granular clinical permissions and audit viewer remain pending. Test with fictional data.

## v0.9.5.0 invoice repair preview
Manual invoices accept optional catalogue codes, with a required narrative; consultation-linked invoices still require both active codes. Billing shows validation reasons and live VAT using the same calculation as the server. VAT remains zero without a saved VAT registration number. Historical invoices are unchanged. 66 backend tests passed; frontend build blocked by missing dependencies. Live database and browser/PDF flows not verified. Production readiness is not certified.

## v0.9.6.0 UAT preview
Adds a synthetic cross-module financial regression test and manual staging acceptance checklist in docs/UAT.md. Existing runtime code is unchanged from v0.9.5.0. Run npm test and npm run build before deploying to isolated staging. Automated tests: 67 passed; manual UAT and live Neon not performed. This is not production approval.

## v0.9.7.0 security hardening preview
JSON requests now enforce a byte limit, decode UTF-8 after collecting chunks, and reject malformed JSON and non-object payloads. Authentication throttle entries expire and the map is bounded. Login rechecks account status and password hash inside the session creation transaction. Existing 67 backend tests pass; these changes have not been exercised by live HTTP acceptance tests. Frontend compilation remains blocked by missing React dependencies. No live database or independent penetration test was performed. This is not a production security sign-off. Rotate previously exposed credentials before deployment.

## 0.9.7.1 preview
Custom organisation-owned staff groups support daily, monthly and annual aggregate turnover permissions only. Group edits revoke assigned sessions. Staff administration displays recent audit events. Financial report PDFs use landscape tables and invoice PDFs use a highlighted total and page footers. No document branding settings or clinical permissions are added. 68 backend tests passed; frontend compilation and PDF rendering are unverified because dependencies are missing. Live database not tested.

### v0.9.7.2 partial preview
Inventory-style reusable tables added for patients, consultations, prescriptions, invoices, ICD submissions, staff and staff audit. Existing tariff and ICD maintenance tables retain server-side search and pagination and receive shared styling. Record actions remain in the selected detail view. Granular permissions and custom branding are unchanged from v0.9.7.1. Other card lists remain pending. Frontend compilation requires installed React dependencies; browser and Neon testing remain outstanding.

## v0.9.7.4 preview
Based on v0.9.7.2. Adds read-only Month End navigation, historical control total and invoice-level age analysis with PDF/CSV exports. Undated transactions and unmatched payment histories are flagged; reconciliation compares the same dated ledger, not an independent ledger. Age uses due date where available, otherwise invoice date. No period locking or closing implemented. Invoice/report PDF palette updated and invoice line headings shaded; rendering not verified. 69 backend tests passed; frontend build blocked by missing React dependencies. No live database changes.

### v0.9.7.5 partial preview
Owner-only accounting period close/reopen, ledger snapshots and transaction-level dated ledger guard; branding colours, banking/footer on invoices and colours on financial exports. Stored in existing PostgreSQL state JSON. Closure conservatively checks all-history reconciliation. No logo upload, complete report pack or granular staff grants yet. Browser, PDF rendering and live database verification outstanding.

Statement fix: single controlled statement panel, patient-keyed reset, abortable requests, four server-side statement modes, seven-row pagination and PDF preview. Browser testing required.

## v0.9.7.6 partial Transactions preview
Practice owner transaction history, invoice PDF preview and fully allocated multi-invoice payments. Unallocated credits, journals, receipt PDFs, allocation reversals and granular permissions are not implemented. Frontend build blocked by missing dependencies.

### v0.9.7.7 partial preview
Adds owner-scoped receipt PDF reprints from committed invoice payment entries, oldest-first allocation assistance and seven-row transaction pagination. Receipt reprints reflect recorded allocations, not a separately stored original receipt. Journals, unallocated credits, reversals, sequential references and granular permissions remain pending; full allocation remains mandatory. 74 backend tests pass; frontend build blocked by missing React dependencies. PDF rendering and live database not verified.

## v0.9.9.11
Administrator Maintenance > Regional settings: independent VAT and regional configuration, audit history and licence fee preview. Date format is stored for future use; no existing documents change. Licence invoicing and payments are not included.

## v0.9.9.12
Administrator licence ledger, invoice VAT snapshots, allocated manual payments and credits, provider statement and browser print preview. Dedicated PDF documents, unallocated payments and gateway integration are not included.

## v0.9.9.14
Opt-in licence policy, grace days, provider warnings and audited temporary overrides. Selected non-clinical mutation endpoints are restricted; clinical access remains available. Partial enforcement only; review endpoint coverage before production.

Database backup and recovery: see [v0.9.12.4 runbook](docs/RELEASE-0.9.12.4.md).

See [v0.9.12.6.6 synthetic replay preview](docs/RELEASE-0.9.12.6.6.md).

See [v0.9.12.6.7 Consent Integration & Clinical Scribe Fix](docs/RELEASE-0.9.12.6.7.md).

See [v0.9.12.6.8 Mobile Transcription & OpenAI Error Handling](docs/RELEASE-0.9.12.6.8.md).
