# NexHealth v0.9.12.6.7 — Consent Integration & Clinical Scribe Fix

## Root cause
v0.9.12.6.6 consultation attestation and patient-register consent were independent. The remote recording link only appended an audio-recording event. The recording-permission and scribe routes also required a current ai-assistance register grant. A visible combined consultation grant therefore did not necessarily authorize recording. This was not an OpenAI authentication error.

## Changes
- New HTTPS remote consent links use a versioned fragment and require separate, affirmative decisions on recording/storage and external AI transcription/draft processing. Neither radio choice is preselected. A decline of either prevents AI recording.
- A completed consultation-bound request appends both scoped patient-register events, a combined consultation decision, and a consultation audit entry in the same transaction. Evidence PDF shows both decisions, the request, notice, response and authority.
- Existing remote-audio-v1 invitations remain audio-only and never grant AI or combined consultation consent automatically. Previous records are retained. No retroactive grants or database migration.
- An owner may manually obtain fresh separate permissions, attest both checkboxes in the consultation consent form and save a combined grant. The backend rejects incomplete scope attestation, staff elevation, invalid guardians and separate family-member consent. The previous manual consultation-only flow remains available.
- New server-backed status endpoint and consultation panel show audio, AI, consultation verification and recording readiness. Status auto-refreshes every five seconds; a manual refresh is available. Remote responses also refresh the consultation history. Recording controls remain blocked until permission is verified. A permission failure stops active recording and discards unsaved audio.
- Existing start, upload, provider-processing and final-save consent gates remain. Cross-owner and disabled-owner access is rejected. Outstanding invitations cannot override a later register or consultation decision, and closed/archived records cannot be newly authorized. Token hashing, separate eight-digit code, attempt lockout, one-use and 24-hour expiry remain.
- Video invitations retain their two-hour lifetime and one-use guest join. New invitations invalidate previous rooms for that consultation. On expiry or connection failure the UI clears the stale link, stops local media and discards unsaved video-call audio; the host can create a new invitation. The guest must use the new link. The expiry is displayed. No automatic renewal or reuse of expired tokens.
- Existing latest-register-event semantics, separate family-member restriction and provider configuration are retained. The real-audio scribe continues to use the existing server-side OpenAI environment settings; administrator synthetic replay/provider preview remains independent.

## How to verify with fictional data
1. Deploy on a test branch backed by a test database. Open Consultations and select/create an active primary-patient appointment.
2. Under Remote audio and AI consent, generate a new link. Share the separate verification code using a verified channel. Open the link in a separate browser and make both choices.
3. Approve both purposes; return to the practice consultation. The status panel should show both granted and consultation consent verified. Start the consultation if still scheduled. Recording should be permitted.
4. Try a second fictional patient who declines AI: recording must remain blocked. Try a withdrawal from Privacy Administration and confirm that permission is lost. Do not reuse existing audio-only decisions to infer AI permission.
5. Alternative: fresh explicit owner attestation of both checkboxes while selecting combined audio/AI grant. Consultations without fresh scoped consent still require the register grants.
6. Test recording, pause, stop, discard, and draft generation with fictional audio. Verify that practitioner review is still required.
7. For remote calls, generate a link, join from a second device, end the call and create a new link. Old invitations must fail; new invitations work while the consultation remains active. Check expiry using the backend test clock rather than modifying live records.

## Verification
- 172 automated backend tests passed, including 10 new integration tests covering missing AI grants, both decisions, refusal, legacy links, later withdrawal, closed consultations, staff restrictions, guardian revocation, ownership, unbound consent and video expiry/reissue.
- TypeScript production typecheck and Vite production build passed.
- Server syntax checks passed.
- No live database, live OpenAI API, browser microphone or two-device WebRTC test was performed. The existing clinical safety and synthetic/fictional-data limitation remains. This is not a production clinical compliance certification.

## Deployment
Use the existing environment variables and Render build/start commands. Preserve the existing database; back it up first and deploy to a test branch. The source archive excludes .env, node_modules and generated dist. A lockfile is included for reproducible dependency resolution. Existing historic consent and consultation audit entries are not rewritten.
