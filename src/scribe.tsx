import { Loading } from './loading';
import { DiagnosticReview, type Diagnostic } from './diagnostic';
import React, { useEffect, useRef, useState } from 'react';
export type ScribeDraft = {
	id: string;
	transcript: string;
	draft: string;
	time: string;
	diagnostic?: Diagnostic;
	approval?: { time: string; assessment: string; plan: string };
};
export function Scribe({
	id,
	patientId,
	active,
	consented,
	drafts,
	refresh,
	approve,
}: {
	id: string;
	patientId: string;
	active: boolean;
	consented: boolean;
	drafts: ScribeDraft[];
	refresh: () => void;
	approve: (a: object) => void;
}) {
	const recorder = useRef<MediaRecorder | null>(null),
		stream = useRef<MediaStream | null>(null),
		chunks = useRef<Blob[]>([]),
		alive = useRef(true),
		allowed = useRef(active && consented);
	allowed.current = active && consented;
	const [status, setStatus] = useState('idle'),
		[error, setError] = useState(''),
		[blob, setBlob] = useState<Blob | null>(null);
	useEffect(() => {
		alive.current = true;
		return () => {
			alive.current = false;
			if (recorder.current && recorder.current.state !== 'inactive') recorder.current.stop();
			stream.current?.getTracks().forEach((t) => t.stop());
		};
	}, []);
	useEffect(() => {
		if (!active || !consented) {
			if (recorder.current && recorder.current.state !== 'inactive') recorder.current.stop();
			stream.current?.getTracks().forEach((t) => t.stop());
			setBlob(null);
			setStatus('idle');
		}
	}, [active, consented]);
	async function start() {
		try {
			setError('');
			setBlob(null);
			const media = await navigator.mediaDevices.getUserMedia({ audio: true });
			if (!alive.current || !allowed.current) {
				media.getTracks().forEach((t) => t.stop());
				return;
			}
			stream.current = media;
			const r = new MediaRecorder(media);
			recorder.current = r;
			chunks.current = [];
			r.ondataavailable = (e) => {
				if (e.data.size) chunks.current.push(e.data);
			};
			r.onstop = () => {
				media.getTracks().forEach((t) => t.stop());
				if (alive.current && allowed.current) {
					const recorded = new Blob(chunks.current, { type: r.mimeType });
					setBlob(recorded);
					setStatus('ready');
				}
			};
			r.start(1000);
			setStatus('recording');
		} catch (e) {
			stream.current?.getTracks().forEach((t) => t.stop());
			setError(String(e));
		}
	}
	async function upload(recorded = blob) {
		if (!recorded) return;
		setStatus('processing');
		setError('');
		try {
			const r = await fetch('/api/scribe', {
				method: 'POST',
				headers: { 'Content-Type': recorded.type, 'X-Consultation-Id': id },
				body: recorded,
			});
			const j = await r.json();
			if (!r.ok) throw Error(j.error || 'Processing failed');
			setBlob(null);
			setStatus('idle');
			refresh();
		} catch (e) {
			setError(String(e));
			setStatus('ready');
		}
	}
	return (
		<section className="request">
			<h3>AI clinical scribe</h3>
			{status === 'processing' && <Loading label="Preparing clinical draft…" />}
			<p>
				Prototype: fictional consultations only. Audio is sent to the configured AI provider. Drafts require
				practitioner review.
			</p>
			{active && consented ? (
				<>
					<p aria-live="polite">{status === 'recording' ? 'Recording microphone now' : status}</p>
					{['idle', 'ready'].includes(status) && <button onClick={start}>Start recording</button>}
					{status === 'recording' && (
						<button
							onClick={() => {
								recorder.current?.pause();
								setStatus('paused');
							}}
						>
							Pause
						</button>
					)}
					{status === 'paused' && (
						<button
							onClick={() => {
								recorder.current?.resume();
								setStatus('recording');
							}}
						>
							Resume
						</button>
					)}
					{['recording', 'paused'].includes(status) && (
						<button onClick={() => recorder.current?.stop()}>Stop</button>
					)}
					{status === 'ready' && blob && (
						<>
							<p>{Math.round(blob.size / 1024)} KB recorded</p>
							<button onClick={() => upload()}>Save audio and generate AI draft</button>
							<button
								onClick={() => {
									setBlob(null);
									setStatus('idle');
								}}
							>
								Discard
							</button>
						</>
					)}
				</>
			) : (
				<p>Start consultation and grant explicit audio-recording-and-ai consent first.</p>
			)}
			{error && <p role="alert">{error}</p>}
			<CodeSearch />
			{drafts.map((d) => (
				<article key={d.id}>
					<h4>
						{d.approval ? 'Reviewed AI draft' : 'Unapproved AI draft'} — {new Date(d.time).toLocaleString()}
					</h4>
					<audio
						controls
						preload="none"
						src={
							'/api/recording?consultation=' + encodeURIComponent(id) + '&id=' + encodeURIComponent(d.id)
						}
					/>
					<details>
						<summary>Transcript</summary>
						<p style={{ whiteSpace: 'pre-wrap' }}>{d.transcript}</p>
					</details>
					<p style={{ whiteSpace: 'pre-wrap' }}>{d.draft}</p>
					<DiagnosticReview
						id={id}
						patientId={patientId}
						recordingId={d.id}
						draft={d.diagnostic}
						enabled={active && consented}
						refresh={refresh}
					/>
					{d.approval ? (
						<p>Approved {new Date(d.approval.time).toLocaleString()}</p>
					) : (
						active && (
							<form
								className="form"
								onSubmit={(e) => {
									e.preventDefault();
									const f = new FormData(e.currentTarget);
									approve({
										recordingId: d.id,
										assessment: f.get('assessment'),
										plan: f.get('plan'),
										attested: f.get('attested') === 'on',
									});
								}}
							>
								<label>
									Reviewed assessment
									<textarea name="assessment" required maxLength={4000} />
								</label>
								<label>
									Reviewed plan
									<textarea name="plan" required maxLength={4000} />
								</label>
								<label>
									<input type="checkbox" name="attested" required /> I reviewed and corrected this
									draft
								</label>
								<button>Approve clinical notes</button>
							</form>
						)
					)}
				</article>
			))}
		</section>
	);
}

function CodeSearch() {
	const [q, setQ] = useState(''),
		[rows, setRows] = useState<{ code: string; description: string }[]>([]),
		[err, setErr] = useState('');
	return (
		<div>
			<h4>ICD-10 reference lookup (July 2014)</h4>
			<p>Historical reference only; verify against current South African coding standards.</p>
			<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Code or description" />
			<button
				onClick={async () => {
					try {
						const r = await fetch('/api/icd10?q=' + encodeURIComponent(q));
						if (!r.ok) throw Error('Lookup failed');
						setRows(await r.json());
						setErr('');
					} catch (e) {
						setErr(String(e));
					}
				}}
			>
				Search
			</button>
			{err && <p>{err}</p>}
			{rows.map((r) => (
				<p key={r.code}>
					{r.code} — {r.description}
				</p>
			))}
		</div>
	);
}
