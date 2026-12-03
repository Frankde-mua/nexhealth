import { MedicineLookup } from './medicine-lookup';
import { Loading } from './loading';
import React, { useEffect, useState } from 'react';
export type Medicine = {
	owner?: string;
	cost_cents?: number | null;
	selling_cents?: number | null;
	importance: string;
	minimum: number | null;
	reorder_quantity: number | null;
	code: string;
	english: string;
	packsize: string | null;
	nappi: string | null;
	strength: string | null;
	fee: string | null;
	last_invoice: string | null;
	reserved?: number;
	available?: number;
	on_hand: number;
	last_received: string | null;
	last_issued: string | null;
};
export function useMedicines(q: string, offset: number, revision: string | number = 0) {
	const [data, D] = useState<{ rows: Medicine[]; total: number }>({ rows: [], total: 0 }),
		[error, E] = useState(''),
		[loading, B] = useState(true);
	useEffect(() => {
		let live = true;
		B(true);
		E('');
		fetch('/api/medicines?q=' + encodeURIComponent(q) + '&offset=' + offset)
			.then(async (r) => {
				const j = await r.json();
				if (!r.ok) throw Error(j.error);
				if (live) {
					D(j);
					E('');
				}
			})
			.catch((e) => {
				if (live) E(String(e));
			})
			.finally(() => {
				if (live) B(false);
			});
		return () => {
			live = false;
		};
	}, [q, offset, revision]);
	return { data, error, loading };
}
export function MedicinePicker({ onPick, required = true }: { onPick?: (m: Medicine) => void; required?: boolean }) {
	const [selected, S] = useState<Medicine | null>(null),
		[open, O] = useState(false);
	return (
		<div className="medicine-picker">
			<label>
				Medicine
				<input
					required={required}
					value={selected ? selected.code + ' · ' + selected.english : ''}
					onChange={() => {
						S(null);
						O(true);
					}}
					onClick={() => O(true)}
					placeholder="Select medicine"
				/>
			</label>
			<input type="hidden" name="medicineCode" value={selected?.code || ''} />
			{open && (
				<MedicineLookup
					close={() => O(false)}
					pick={(m) => {
						S(m);
						onPick?.(m);
						O(false);
					}}
				/>
			)}
		</div>
	);
}
export function Medicines({ revision = '', pharmacy = false }: { revision?: string; pharmacy?: boolean }) {
	const [q, Q] = useState(''),
		[offset, O] = useState(0),
		[policyRevision, R] = useState(0),
		[selected, S] = useState<Medicine | null>(null),
		[pricing, P] = useState<Medicine | null>(null),
		[editing, Edit] = useState<Medicine | null>(null),
		[saving, B] = useState(false),
		[failure, F] = useState('');
	const { data, error, loading } = useMedicines(q, offset, revision + ':' + policyRevision);
	const columns = pharmacy
		? ([
				'code',
				'english',
				'nappi',
				'packsize',
				'strength',
				'on_hand',
				'reserved',
				'available',
				'cost_cents',
				'selling_cents',
				'last_received',
				'last_issued',
			] as const)
		: ([
				'code',
				'english',
				'packsize',
				'nappi',
				'strength',
				'fee',
				'last_invoice',
				'on_hand',
				'importance',
				'minimum',
				'reorder_quantity',
				'last_received',
				'last_issued',
			] as const);
	return (
		<section className="panel medicine-catalogue">
			<h2>{pharmacy ? 'Pharmacy medicine catalogue' : 'Medicine catalogue'}</h2>
			<p>
				{pharmacy
					? 'Manage your own stock and prices. Catalogue entries are reference medicines.'
					: 'Search and configure medicine stock monitoring.'}
			</p>
			<label>
				Search medicine
				<input
					placeholder="Code, English or NAPPI Code"
					value={q}
					onChange={(e) => {
						Q(e.target.value);
						O(0);
					}}
				/>
			</label>
			{(error || failure) && <p role="alert">{error || failure}</p>}
			{loading && <Loading label="Loading medicine catalogue…" />}
			<div aria-busy={loading} className="medicine-scroll" tabIndex={0} aria-label="Medicine catalogue table">
				<table className="medicine-table">
					<thead>
						<tr>
							{columns.map((c) => (
								<th key={c}>
									{c === 'cost_cents'
										? 'Cost price'
										: c === 'selling_cents'
											? 'Selling price'
											: c === 'nappi'
												? 'NAPPI Code'
												: c === 'importance'
													? 'Stock Importance'
													: c === 'minimum'
														? 'Minimum Stock'
														: c.replaceAll('_', ' ').toUpperCase()}
								</th>
							))}
							<th>Actions</th>
						</tr>
					</thead>
					<tbody>
						{data.rows.map((m) => (
							<tr key={m.code}>
								{columns.map((c) => (
									<td key={c}>
										{c === 'importance' ? (
											<span className={'importance-tag importance-' + m.importance.toLowerCase()}>
												{m.importance}
											</span>
										) : c === 'cost_cents' || c === 'selling_cents' ? (
											m[c] == null ? (
												'—'
											) : (
												(m[c]! / 100).toFixed(2)
											)
										) : (
											(m[c] ?? '—')
										)}
									</td>
								))}
								<td>
									<button
										type="button"
										onClick={() => {
											P(m);
											F('');
										}}
									>
										Prices
									</button>
									{!pharmacy && (
										<button
											type="button"
											onClick={() => {
												S(m);
												F('');
											}}
										>
											Configure
										</button>
									)}
									{m.owner && (
										<button
											type="button"
											onClick={() => {
												Edit(m);
												F('');
											}}
										>
											Edit
										</button>
									)}
								</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>
			<div className="medicine-pagination">
				<button disabled={loading || !offset} onClick={() => O(offset - 10)}>
					Previous
				</button>{' '}
				<button disabled={loading || offset + 10 >= data.total} onClick={() => O(offset + 10)}>
					Next
				</button>{' '}
				<small>
					Showing {data.total ? offset + 1 : 0}–{Math.min(offset + 10, data.total)} of{' '}
					{data.total.toLocaleString()} records
				</small>
			</div>
			{pricing && (
				<div className="agent-overlay">
					<form
						className="panel agent-dialog"
						role="dialog"
						aria-modal="true"
						onSubmit={async (e) => {
							e.preventDefault();
							const f = new FormData(e.currentTarget);
							const cents = (k: string) => (f.get(k) === '' ? null : Math.round(Number(f.get(k)) * 100));
							B(true);
							F('');
							try {
								const r = await fetch('/api/medicine-prices', {
									method: 'POST',
									headers: { 'Content-Type': 'application/json' },
									body: JSON.stringify({
										code: pricing.code,
										cost_cents: cents('cost'),
										selling_cents: cents('selling'),
									}),
								});
								const j = await r.json();
								if (!r.ok) throw Error(j.error);
								P(null);
								R((v) => v + 1);
							} catch (e) {
								F(String(e));
							} finally {
								B(false);
							}
						}}
					>
						<h3>Organisation prices — {pricing.english}</h3>
						{failure && <p role="alert">{failure}</p>}
						{(['cost', 'selling'] as const).map((k) => (
							<label key={k}>
								{k === 'cost' ? 'Cost price' : 'Selling price'}
								<input
									name={k}
									type="number"
									min="0"
									step="0.01"
									defaultValue={
										pricing[k === 'cost' ? 'cost_cents' : 'selling_cents'] == null
											? ''
											: pricing[k === 'cost' ? 'cost_cents' : 'selling_cents']! / 100
									}
								/>
							</label>
						))}
						<button disabled={saving}>Save prices</button>
						<button type="button" disabled={saving} onClick={() => P(null)}>
							Cancel
						</button>
					</form>
				</div>
			)}
			{editing && (
				<div className="agent-overlay">
					<form
						className="panel agent-dialog"
						role="dialog"
						aria-modal="true"
						onSubmit={async (e) => {
							e.preventDefault();
							B(true);
							F('');
							try {
								const r = await fetch('/api/medicines', {
									method: 'PATCH',
									headers: { 'Content-Type': 'application/json' },
									body: JSON.stringify({
										...Object.fromEntries(new FormData(e.currentTarget)),
										code: editing.code,
									}),
								});
								const j = await r.json();
								if (!r.ok) throw Error(j.error);
								Edit(null);
								R((v) => v + 1);
							} catch (e) {
								F(String(e));
							} finally {
								B(false);
							}
						}}
					>
						<h3>Edit medicine — {editing.code}</h3>
						{failure && <p role="alert">{failure}</p>}
						{(['english', 'nappi', 'packsize', 'strength', 'fee'] as const).map((k) => (
							<label key={k}>
								{k === 'nappi' ? 'NAPPI Code' : k}
								<input name={k} required={k === 'english'} defaultValue={editing[k] ?? ''} />
							</label>
						))}
						<button disabled={saving}>Save medicine</button>
						<button type="button" disabled={saving} onClick={() => Edit(null)}>
							Cancel
						</button>
					</form>
				</div>
			)}
			{selected && (
				<div className="agent-overlay">
					<form
						role="dialog"
						aria-modal="true"
						aria-label="Stock monitoring configuration"
						className="panel agent-dialog"
						key={selected.code}
						onSubmit={async (e) => {
							e.preventDefault();
							const f = new FormData(e.currentTarget);
							B(true);
							F('');
							try {
								const r = await fetch('/api/action', {
									method: 'POST',
									headers: { 'Content-Type': 'application/json' },
									body: JSON.stringify({
										type: 'agent.policy',
										medicineCode: selected.code,
										importance: f.get('importance'),
										minimum: Number(f.get('minimum')),
										quantity: Number(f.get('quantity')),
										enabled: true,
										paediatric: f.get('paediatric') === 'on',
									}),
								});
								const j = await r.json();
								if (!r.ok) throw Error(j.error);
								S(null);
								R((v) => v + 1);
							} catch (e) {
								F(String(e));
							} finally {
								B(false);
							}
						}}
					>
						<h3>Stock monitoring — {selected.english}</h3>
						<label>
							Stock Importance
							<select name="importance" defaultValue={selected.importance}>
								{['Unclassified', 'Critical', 'High', 'Normal', 'Low'].map((v) => (
									<option key={v}>{v}</option>
								))}
							</select>
						</label>
						<label>
							Minimum stock
							<input
								name="minimum"
								type="number"
								min="0"
								defaultValue={selected.minimum ?? 10}
								required
							/>
						</label>
						<label>
							Reorder quantity
							<input
								name="quantity"
								type="number"
								min="1"
								max="100000"
								defaultValue={selected.reorder_quantity ?? 50}
								required
							/>
						</label>
						<label>
							<input type="checkbox" name="paediatric" /> Paediatric medication
						</label>
						<button disabled={saving}>Save monitoring policy</button>
						<button type="button" onClick={() => S(null)}>
							Cancel
						</button>
					</form>
				</div>
			)}
		</section>
	);
}
