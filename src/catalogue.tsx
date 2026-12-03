import { Loading } from './loading';
import React, { useState } from 'react';
type Row = { id: string; code: string; description: string; reference: string; reason: string; status: string };
export function Catalogue({ admin = false }: { admin?: boolean }) {
	const [rows, setRows] = useState<Row[]>([]),
		[message, setMessage] = useState(''),
		[busy, setBusy] = useState(false);
	async function call(a: object) {
		const r = await fetch('/api/catalogue', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify(a),
		});
		const j = await r.json();
		if (!r.ok) throw Error(j.error);
		return j;
	}
	async function run(a: object) {
		setBusy(true);
		try {
			await call(a);
			setRows(await call({ action: 'list' }));
			setMessage('Request completed');
		} catch (e) {
			setMessage(String(e));
		} finally {
			setBusy(false);
		}
	}
	return (
		<section className="panel">
			<h3>ICD-10 catalogue management</h3>
			{busy && <Loading label="Processing catalogue…" />}
			<p>Use an official reference. Submitted codes require administrator approval.</p>
			<form
				className="form"
				onSubmit={(e) => {
					e.preventDefault();
					run({ action: 'submit', ...Object.fromEntries(new FormData(e.currentTarget)) });
				}}
			>
				<label>
					Code
					<input name="code" required maxLength={8} />
				</label>
				<label>
					Description
					<input name="description" required maxLength={1000} />
				</label>
				<label>
					Official reference
					<input name="reference" required maxLength={1000} />
				</label>
				<label>
					Reason
					<input name="reason" required maxLength={1000} />
				</label>
				<button disabled={busy}>Submit missing code</button>
			</form>
			<button disabled={busy} onClick={() => run({ action: 'list' })}>
				Refresh submissions
			</button>
			{rows.map((r) => (
				<article key={r.id} className="request">
					<strong>
						{r.code} — {r.description}
					</strong>
					<p>
						{r.reference} · {r.reason} · {r.status}
					</p>
					{admin && r.status === 'pending' && (
						<>
							<button disabled={busy} onClick={() => run({ action: 'approve', id: r.id })}>
								Approve
							</button>
							<button disabled={busy} onClick={() => run({ action: 'reject', id: r.id })}>
								Reject
							</button>
						</>
					)}
				</article>
			))}
			{admin && (
				<form
					className="form"
					onSubmit={(e) => {
						e.preventDefault();
						run(Object.fromEntries(new FormData(e.currentTarget)));
					}}
				>
					<h4>Manage existing code (exact stored code)</h4>
					<label>
						Action
						<select name="action">
							<option value="edit">Edit description</option>
							<option value="deactivate">Deactivate</option>
							<option value="activate">Activate</option>
						</select>
					</label>
					<label>
						Code
						<input name="code" required />
					</label>
					<label>
						New description (edit only)
						<input name="description" />
					</label>
					<label>
						Official reference (edit only)
						<input name="reference" />
					</label>
					<label>
						Reason
						<input name="reason" required />
					</label>
					<button disabled={busy}>Apply change</button>
				</form>
			)}
			<p role="status">{message}</p>
		</section>
	);
}
