# NexHealth v0.9.12.6.8 — Mobile Transcription & OpenAI Error Handling

## Reported issue
The mobile consultation recorder captured approximately 1 MB of audio and returned "Transcription failed" when saving. In v0.9.12.6.7 that message is thrown only after the OpenAI transcription endpoint returns a non-success HTTP response. The screenshot does not establish whether OpenAI rejected the audio, API credential, model, quota, or another request detail.

## Changes
- Explicit supported audio-only MediaRecorder MIME negotiation on local and video consultation recorders. Finalize a complete recording when stopped rather than using timed fragments. Use M4A upload filenames for audio-only MP4 and retain appropriate MIME metadata.
- Validate supported container headers and upload size before sending audio to OpenAI. Report incomplete/incorrectly labelled files and empty recordings.
- Surface safe, actionable OpenAI errors for 401 credentials, 403 permission restrictions, 429 quota/rate limits, 404/model errors, 400/415/422 invalid request/audio, 413 size and 5xx service errors. Timeout, network and malformed response errors are distinct. Return upstream status and sanitized request ID when available. Never return or log upstream raw error content, audio, transcript, credentials, patient identifiers or prompts.
- Keep unsaved audio in browser memory after upload failures while consent remains valid. Allow manual retry; no automatic retry or provider fallback. Consent withdrawal still discards unsaved audio.
- Preserve existing OpenAI server-side environment routing. Explicit TRANSCRIPTION_MODEL and OPENAI_MODEL values remain respected; the default file-transcription model changes to gpt-transcribe per current OpenAI guidance. Administrator synthetic-only routes do not send real consultation audio.
- Recheck session and both patient-register/consultation permissions after transcription and before the clinical draft request, as well as existing checks before sending audio and saving clinical output.
- No schema migration. Existing encryption and historical consent records are retained.

## Configuration
Render Environment: keep CLINICAL_AI_ENABLED=true only for approved fictional-data testing, a valid server-side OPENAI_API_KEY, the existing RECORDING_KEY, and valid OPENAI_MODEL and TRANSCRIPTION_MODEL values.
For a fresh test, TRANSCRIPTION_MODEL=gpt-transcribe is the recommended default; an explicit supported model already configured may remain. A ChatGPT subscription does not supply API billing. Do not share API keys in chat or logs.
Official documentation: https://developers.openai.com/api/docs/guides/speech-to-text

## Verify after deployment
Use a fictional test patient, start an active consented consultation, record a short spoken sentence on the affected mobile browser, stop, and save. If it fails, record the new HTTP error and reference in the UI or Render logs (without patient data or secrets). Check OpenAI project billing, key permissions, model access and audio format according to the reported error. The old unsaved audio is not persisted across reload/deployment.

## Verification
- 179 automated backend tests passed; seven new mocked transcription tests cover M4A upload metadata, default/explicit models, malformed recording, safe provider errors, network/JSON errors, inter-stage consent and successful mocked file processing.
- TypeScript and Vite production build passed.
- No real OpenAI credentials, live provider calls, live Neon, or iPhone/browser recording tests were performed. The exact reported upstream rejection remains unconfirmed; mobile compatibility improvement is not a guarantee that quota or credentials are correct.
- Fictional-data-only limitation retained.

Build: npm ci --include=dev && npm run build
Start: npm run server
