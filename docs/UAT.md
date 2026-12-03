# NexHealth v0.9.6.0 - User acceptance testing

Use a separate staging Render service and isolated Neon database with fictional patients only. Do not use production credentials, real patient information or real refunds. Back up database and recording encryption key before upgrades. Run npm install --include=dev, npm test, npm run build; deploy only if successful. Verify /health returns HTTP 200 and {"ok":true}. Record actual result, tester, date, evidence and defect for each case. All manual cases start NOT RUN.

| ID | Scenario | Expected result | Status |
|---|---|---|---|
| U01 | Login as practice owner; log out | Session works and protected pages require login after logout | NOT RUN |
| U02 | Create fictional patient and family member; refresh | Shared account, distinct member codes, persisted data | NOT RUN |
| U03 | Set VAT number (fictional), 15%, exclusive; create manual invoice R350 | Save enabled, net R350, VAT R52.50, total R402.50 | NOT RUN |
| U04 | Change VAT mode to inclusive; create R350 invoice | Net R304.35, VAT R45.65, total R350 | NOT RUN |
| U05 | Change VAT rate to 20%; inspect prior invoice | Original VAT remains unchanged | NOT RUN |
| U06 | Pay exclusive invoice in full; credit R201.25; record refund R201.25 | Credit VAT R26.25, closing balance zero; no second VAT reversal | NOT RUN |
| U07 | Export statement, daybook, VAT and turnover PDF/CSV | Values match transactions, PDFs readable, no foreign records | NOT RUN |
| U08 | Create consultation and prescription for member | Correct member; review required; recorded allergies acknowledged | NOT RUN |
| U09 | Attempt recording without consent or after withdrawal | Blocked | NOT RUN |
| U10 | Create finance and restricted staff; disable account | Only permitted routes available; disabled session revoked | NOT RUN |
| U11 | Practice requests medication; pharmacy responds and dispatches; practice receives | Correct visibility and stock movement | NOT RUN |
| U12 | Open second organisation and attempt first organisation record access | Access denied or no records returned | NOT RUN |
| U13 | Restart staging service and sign in | Records persist; no duplicate transactions | NOT RUN |
| U14 | Test mobile layout and invoice Save button in desktop browser | Controls usable; validation message visible | NOT RUN |
| U15 | Reconcile financial records and compare report totals | No unexplained differences | NOT RUN |

## Release gates
All critical scenarios must pass, no unresolved critical/high defects, successful frontend build and staging database integration, reviewed PDF outputs, independent security and clinical review, POPIA assessment, backup and restore drill, authorised sign-off. This checklist is not a compliance certification. Pending features from earlier releases remain pending. Record sign-off separately for clinical, finance, pharmacy and technical owners. Never mark an unexecuted case passed.
