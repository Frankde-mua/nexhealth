import { Loading } from './loading';
import { Catalogue } from './catalogue';
import React, { useState } from 'react';
export type Diagnostic = {
	subjective: string[];
	objective: string[];
	missingInformation: string[];
	redFlags: string[];
	investigations: string[];
	plan: string[];
	differential: { condition: string; support: string; against: string; uncertainty: string }[];
};
export function DiagnosticReview({
	id,
	patientId,
	recordingId,
	draft,
	enabled,
	refresh,
}: {
	id: string;
	patientId: string;
	recordingId: string;
	draft?: Diagnostic;
	enabled: boolean;
	refresh: () => void;
}) {
	const [busy, setBusy] = useState(false),
		[error, setError] = useState(''),
		[q, setQ] = useState(''),
		[codes, setCodes] = useState<{ code: string; description: string }[]>([]),
		[code, setCode] = useState('');
	async function request(path: string, body: object) {
		setBusy(true);
		setError('');
		try {
			const r = await fetch(path, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(body),
			});
			const j = await r.json();
			if (!r.ok) throw Error(j.error || 'Request failed');
			refresh();
		} catch (e) {
			setError(String(e));
		} finally {
			setBusy(false);
		}
	}
	return (
		<section className="request">
			<h4>Diagnostic decision support</h4>
			{busy && <Loading label="Processing clinical draft…" />}
			<p>
				Provisional AI output, not a diagnosis. Verify against examination and current clinical guidance. No
				listed red flags does not establish safety.
			</p>
			{enabled && (
				<button disabled={busy} onClick={() => request('/api/diagnostic', { id, recordingId })}>
					Generate structured diagnostic draft
				</button>
			)}
			{draft && (
				<>
					<h5>Possible diagnoses</h5>
					{draft.differential.map((d, i) => (
						<div key={i}>
							<strong>{d.condition}</strong>
							<p>Supporting evidence: {d.support}</p>
							<p>Contrary evidence: {d.against}</p>
							<p>Uncertainty: {d.uncertainty}</p>
						</div>
					))}
					{(
						['subjective', 'objective', 'missingInformation', 'redFlags', 'investigations', 'plan'] as const
					).map((k) => (
						<div key={k}>
							<strong>{k}</strong>
							<ul>
								{draft[k].map((v, i) => (
									<li key={i}>{v}</li>
								))}
							</ul>
						</div>
					))}
					{enabled && (
						<>
							<details>
								<summary>Add missing ICD-10 code</summary>
								<Catalogue />
							</details>
							<label>
								Search ICD-10
								<input value={q} onChange={(e) => setQ(e.target.value)} />
							</label>
							<button
								disabled={busy}
								onClick={async () => {
									try {
										const r = await fetch('/api/icd10?q=' + encodeURIComponent(q));
										if (!r.ok) throw Error('Lookup failed');
										setCodes(await r.json());
									} catch (e) {
										setError(String(e));
									}
								}}
							>
								Search
							</button>
							<form
								className="form"
								onSubmit={(e) => {
									e.preventDefault();
									const f = new FormData(e.currentTarget);
									request('/api/action', {
										type: 'clinical.confirmDiagnosis',
										id,
										patientId,
										recordingId,
										code,
										assessment: f.get('assessment'),
										plan: f.get('plan'),
										attested: f.get('attested') === 'on',
									});
								}}
							>
								<label>
									ICD-10 code (2014 reference; verify current code)
									<select required value={code} onChange={(e) => setCode(e.target.value)}>
										<option value="">Select code</option>
										{codes.map((c) => (
											<option key={c.code} value={c.code}>
												{c.code} — {c.description}
											</option>
										))}
									</select>
								</label>
								<label>
									Practitioner assessment
									<textarea name="assessment" required maxLength={4000} />
								</label>
								<label>
									Practitioner plan
									<textarea name="plan" required maxLength={4000} />
								</label>
								<label>
									<input name="attested" type="checkbox" required /> I reviewed the evidence,
									diagnosis, code and plan
								</label>
								<button disabled={busy}>Confirm diagnosis and save notes</button>
							</form>
						</>
					)}
				</>
			)}
			{error && <p role="alert">{error}</p>}
		</section>
	);
}
