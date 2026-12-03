import { Loading } from './loading';
import React, { useEffect, useState } from 'react';
export type Entry = {
	id: string;
	code: string;
	description: string;
	feeCents?: number | null;
	active: boolean;
	source: string;
};
export async function maintenanceCall(a: object) {
	const r = await fetch('/api/maintenance', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(a),
	});
	const j = await r.json();
	if (!r.ok) throw Error(j.error);
	return j;
}
export function Maintenance({ initialKind }: { initialKind: 'tariff' | 'icd' }) {
	const kind = initialKind;
	const [q, Q] = useState(''),
		[offset, O] = useState(0),
		[data, D] = useState<{ rows: Entry[]; total: number }>({ rows: [], total: 0 }),
		[edit, E] = useState<Partial<Entry> | null>(null),
		[error, X] = useState(''),
		[busy, B] = useState(false),
		[loading, J] = useState(true),
		[preview, P] = useState<string[][]>([]);
	const load = () => {
		J(true);
		return maintenanceCall({ action: 'list', kind, q, offset })
			.then(D)
			.catch((e) => X(String(e)))
			.finally(() => J(false));
	};
	useEffect(() => {
		void load();
	}, [kind, q, offset]);
	return (
		<section className="panel">
			<h3>{kind === 'tariff' ? 'Tariff Table' : 'ICD-10 Table'}</h3>
			<p>{data.total} records · Practice-specific changes</p>
			<input
				placeholder="Search code or description"
				value={q}
				onChange={(e) => {
					Q(e.target.value);
					O(0);
				}}
			/>
			<button onClick={() => E({ active: true })}>New {kind === 'tariff' ? 'Tariff' : 'ICD-10'}</button>
			<label>
				Import CSV (code,description,fee)
				<input
					type="file"
					accept=".csv"
					onChange={async (e) => {
						try {
							const file = e.target.files?.[0];
							if (!file) return;
							const text = await file.text();
							const parsed: string[][] = [];
							let row: string[] = [],
								cell = '',
								quoted = false;
							for (let i = 0; i < text.length; i++) {
								const c = text[i];
								if (c === '"') {
									if (quoted && text[i + 1] === '"') {
										cell += '"';
										i++;
									} else quoted = !quoted;
								} else if (!quoted && (c === ',' || c === '\n')) {
									row.push(cell.trim());
									cell = '';
									if (c === '\n') {
										parsed.push(row);
										row = [];
									}
								} else if (c !== '\r' || quoted) cell += c;
							}
							if (quoted) throw Error('Unclosed CSV quote');
							row.push(cell.trim());
							if (row.some(Boolean)) parsed.push(row);
							if (parsed[0]?.[0].toLowerCase() === 'code') parsed.shift();
							P(parsed.filter((r) => r.some(Boolean)));
							X('');
						} catch (e) {
							X(String(e));
						}
					}}
				/>
			</label>
			{preview.length > 0 && (
				<div>
					<p>{preview.length} rows ready for import. Existing codes will be rejected.</p>
					{preview.slice(0, 5).map((r, i) => (
						<p key={i}>{r.join(' · ')}</p>
					))}
					<button
						disabled={busy}
						onClick={async () => {
							B(true);
							let count = 0;
							const errors: string[] = [];
							for (const r of preview) {
								try {
									await maintenanceCall({
										action: 'save',
										kind,
										code: r[0],
										description: r[1],
										feeCents: kind === 'tariff' && r[2] ? Math.round(Number(r[2]) * 100) : null,
										active: true,
									});
									count++;
								} catch (e) {
									errors.push(r[0] + ': ' + String(e));
								}
							}
							P([]);
							X(`Imported ${count}; rejected ${errors.length}. ${errors.slice(0, 5).join('; ')}`);
							B(false);
							await load();
						}}
					>
						Confirm import
					</button>
					<button onClick={() => P([])}>Cancel import</button>
				</div>
			)}
			{error && <p role="alert">{error}</p>}
			{edit && (
				<form
					className="form"
					key={edit.id || 'new'}
					onSubmit={async (e) => {
						e.preventDefault();
						const f = new FormData(e.currentTarget);
						B(true);
						try {
							await maintenanceCall({
								action: 'save',
								kind,
								id: edit.id,
								code: f.get('code'),
								description: f.get('description'),
								feeCents: f.get('fee') ? Math.round(Number(f.get('fee')) * 100) : null,
								active: f.get('active') === 'on',
							});
							E(null);
							await load();
						} catch (e) {
							X(String(e));
						} finally {
							B(false);
						}
					}}
				>
					<label>
						Code
						<input name="code" defaultValue={edit.code} readOnly={!!edit.id} required />
					</label>
					<label>
						Description
						<input name="description" defaultValue={edit.description} required />
					</label>
					{kind === 'tariff' && (
						<label>
							Fee (practice currency)
							<input
								name="fee"
								type="number"
								min="0"
								step="0.01"
								defaultValue={edit.feeCents == null ? '' : edit.feeCents / 100}
							/>
						</label>
					)}
					<label>
						<input type="checkbox" name="active" defaultChecked={edit.active} />
						Active
					</label>
					<button disabled={busy}>Save</button>
					<button type="button" onClick={() => E(null)}>
						Cancel
					</button>
				</form>
			)}
			{(loading || busy) && <Loading label={busy ? 'Saving changes…' : 'Loading catalogue…'} />}
			<div aria-busy={loading || busy} style={{ overflowX: 'auto' }}>
				<table>
					<thead>
						<tr>
							<th>Code</th>
							<th>Description</th>
							{kind === 'tariff' && <th>Fee</th>}
							<th>Status</th>
							<th>Source</th>
							<th />
						</tr>
					</thead>
					<tbody>
						{data.rows.map((r) => (
							<tr key={r.id}>
								<td>{r.code}</td>
								<td>{r.description}</td>
								{kind === 'tariff' && (
									<td>{r.feeCents == null ? 'Not set' : (r.feeCents / 100).toFixed(2)}</td>
								)}
								<td>{r.active ? 'Active' : 'Inactive'}</td>
								<td>{r.source}</td>
								<td>
									<button onClick={() => E(r)}>Edit</button>
								</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>
			<p aria-live="polite">
				Showing {data.total ? offset + 1 : 0}–{Math.min(offset + 10, data.total)} of {data.total} records
			</p>
			<button disabled={!offset} onClick={() => O(Math.max(0, offset - 10))}>
				Previous
			</button>{' '}
			<button disabled={offset + 10 >= data.total} onClick={() => O(offset + 10)}>
				Next
			</button>
		</section>
	);
}
