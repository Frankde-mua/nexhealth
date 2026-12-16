# v0.9.12.6.6 — Real-time transcription synthetic replay preview

Administrator > Maintenance > AI Configuration > Real-time transcription.
Save a Parakeet or OpenAI transcription route, acknowledge synthetic processing, run preview. The server transcribes only the existing bundled WAV, checks the reference and returns ordered words. The browser reveals words every 450 ms, with pause, resume and stop/clear. This is simulated timing after batch inference, not streaming, audio playback or microphone capture. Stop aborts the browser request, not necessarily upstream inference. No patient or billing records are written. Existing integrated scribe remains separate and unchanged. Both gateway flags must be true. No deployment package changes or database migration.

Tests: 162 backend tests passed; server syntax checked. Frontend compilation blocked by missing React dependencies. No live provider or database test. True streaming requires a separately validated streaming-capable inference service, consent and capture controls, and secure session transport. Do not use real patient audio.
