import React, { useEffect, useState } from 'react';
import { Loading } from './loading';
import { money, heading, display, saleRows } from './report-format.mjs';
type Row = Record<string, string | number | null>;
type Data = {
	currency: string;
	daybook: Row[];
	listing: Row[];
	daily: Row[];
	monthly: Row[];
	vat: Row[];
	batches: Row[];
	sales: Row[];
	network: Row[];
	orders: Row[];
	counts: Row[];
	moves: Row[];
};
async function request(path: string, body?: object) {
	const r = await fetch(
		'/api/' + path,
		body
			? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
			: undefined
	);
	const d = await r.json();
	if (!r.ok) throw Error(d.error || 'Request failed');
	return d;
}
function csv(rows: Row[], name: string, currency: string) {
	if (!rows.length) return;
	const keys = Object.keys(rows[0]);
	const cell = (v: unknown) =>
		'"' +
		String(v ?? '')
			.replace(/^[=+@\-\t\r\n]/, "'$&")
			.replace(/"/g, '""') +
		'"';
	const url = URL.createObjectURL(
		new Blob(
			[
				[
					[
						...keys.map((k) => cell(heading(k) + (k.endsWith('Cents') ? ' (major units)' : ''))),
						cell('Report currency'),
					].join(','),
					...rows.map((r) =>
						[
							...keys.map((k) => cell(display(k, r[k], r, currency, true))),
							cell(r.currency || currency),
						].join(',')
					),
				].join('\r\n'),
			],
			{ type: 'text/csv;charset=utf-8' }
		)
	);
	const a = document.createElement('a');
	a.href = url;
	a.download = name + '.csv';
	a.click();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function Table({ rows, name, currency = 'ZAR' }: { rows: Row[]; name: string; currency?: string }) {
	const [page, setPage] = useState(0);
	const keys = Object.keys(rows[0] || {});
	const last = Math.max(0, Math.ceil(rows.length / 10) - 1),
		current = Math.min(page, last);
	return (
		<section className="report-table">
			<div className="report-table-head">
				<div>
					<h3>{name}</h3>
					<small>{rows.length} records</small>
				</div>
				<button disabled={!rows.length} onClick={() => csv(rows, name, currency)}>
					Export CSV
				</button>
			</div>
			{!rows.length ? (
				<p className="report-empty">No records for this selection.</p>
			) : (
				<>
					<div className="report-scroll">
						<table>
							<thead>
								<tr>
									{keys.map((k) => (
										<th key={k}>{heading(k)}</th>
									))}
								</tr>
							</thead>
							<tbody>
								{rows.slice(current * 10, current * 10 + 10).map((r, i) => (
									<tr key={i}>
										{keys.map((k) => (
											<td
												key={k}
												title={String(r[k] ?? '')}
												className={k.endsWith('Cents') ? 'report-money' : ''}
											>
												{['status', 'expiryStatus', 'stage'].includes(k) ? (
													<span
														className={
															'report-status ' +
															(/expired|rejected|cancelled/i.test(
																display(k, r[k], r, currency)
															)
																? 'negative'
																: '')
														}
													>
														{display(k, r[k], r, currency)}
													</span>
												) : (
													display(k, r[k], r, currency)
												)}
											</td>
										))}
									</tr>
								))}
							</tbody>
						</table>
					</div>
					<div className="report-pages">
						<button disabled={!current} onClick={() => setPage(current - 1)}>
							Previous
						</button>
						<span>
							Page {current + 1} of {last + 1}
						</span>
						<button disabled={current === last} onClick={() => setPage(current + 1)}>
							Next
						</button>
					</div>
				</>
			)}
		</section>
	);
}
function Dashboard({ data }: { data: Data }) {
	const [tab, setTab] = useState(0);
	const sales = saleRows(data.sales);
	const groups = Array.from(new Set([data.currency, ...sales.map((r) => String(r.currency || data.currency))]));
	const tabs = [
		['Sales & profit', sales],
		['Daybook', data.daybook],
		['Daily Invoice Listing', data.listing],
		['Daily Turnover', data.daily],
		['Monthly Turnover', data.monthly],
		['VAT Report', data.vat],
		['Stock valuation', data.batches],
		['Expiry', data.batches.filter((b) => b.expiryStatus !== 'Current' && Number(b.quantity) > 0)],
		['Donations', data.network.filter((r) => r.kind === 'donation')],
		['Network purchases', data.network.filter((r) => r.kind === 'purchase')],
		['Supplier purchases', data.orders],
		['Stock movements', data.moves],
	] as [string, Row[]][];
	return (
		<div className="reports-dashboard">
			<div className="report-metrics">
				<article>
					<small>Current stock value</small>
					<strong>
						{money(
							data.batches.reduce((n, b) => n + Number(b.valueCents || 0), 0),
							data.currency
						)}
					</strong>
					<small>{data.batches.filter((b) => b.valueCents == null).length} batches without cost</small>
				</article>
				{groups.map((currency) => {
					const rows = sales.filter((r) => (r.currency || data.currency) === currency);
					const sum = (k: string) => rows.reduce((n, r) => n + Number(r[k] || 0), 0);
					return (
						<React.Fragment key={currency}>
							{[
								['Sales revenue', 'revenueCents'],
								['Recorded gross profit', 'profitCents'],
								['Outstanding', 'outstandingCents'],
							].map(([label, k]) => (
								<article key={k}>
									<small>
										{label} · {currency}
									</small>
									<strong>{money(sum(k), currency)}</strong>
									<small>
										{k === 'profitCents'
											? rows.filter((r) => r.status !== 'credited' && r.profitCents == null)
													.length + ' sales without cost'
											: 'Selected date range'}
									</small>
								</article>
							))}
						</React.Fragment>
					);
				})}
			</div>
			<p className="report-note">
				Amounts use recorded transaction currencies. Gross profit excludes sales without recorded costs;
				Historical VAT and input VAT not recorded are unknown. Turnover net and VAT totals include recorded
				values only. Stock valuation and expiry reflect current stock, not the selected date range.
			</p>
			<div className="report-tabs" role="group" aria-label="Report selection">
				{tabs.map(([name, rows], i) => (
					<button key={name} aria-pressed={tab === i} onClick={() => setTab(i)}>
						{name} <span>{rows.length}</span>
					</button>
				))}
			</div>
			{tabs[tab][0] === 'Monthly Turnover' && (
				<div>
					{data.monthly.map((r, i) => (
						<div key={i}>
							<small>
								{r.period} · {money(Number(r.grossCents), String(r.currency))}
							</small>
							<div
								style={{
									height: 12,
									background: '#087f75',
									width:
										(Math.max(0, Number(r.grossCents)) /
											Math.max(
												1,
												...data.monthly
													.filter((x) => x.currency === r.currency)
													.map((x) => Number(x.grossCents))
											)) *
											100 +
										'%',
								}}
							/>
						</div>
					))}
				</div>
			)}
			<Table key={tab} rows={tabs[tab][1]} name={tabs[tab][0]} currency={data.currency} />
		</div>
	);
}
export function PharmacyReports({ stocktaking }: { stocktaking: boolean }) {
	const [data, setData] = useState<Data>();
	const [from, setFrom] = useState(''),
		[to, setTo] = useState(''),
		[busy, setBusy] = useState(false),
		[error, setError] = useState(''),
		[batch, setBatch] = useState(''),
		[count, setCount] = useState('');
	async function load(body?: object) {
		setBusy(true);
		setError('');
		try {
			if (body) await request('stocktake', body);
			setData(await request('pharmacy-reports?' + new URLSearchParams({ from, to })));
		} catch (e) {
			setError(String(e));
		} finally {
			setBusy(false);
		}
	}
	useEffect(() => {
		void load();
	}, []);
	return (
		<section className="panel">
			<h2>{stocktaking ? 'Physical stocktaking' : 'Pharmacy reports'}</h2>
			{busy && <Loading />}
			{error && <p role="alert">{error}</p>}
			{!stocktaking && (
				<form
					className="form"
					onSubmit={(e) => {
						e.preventDefault();
						void load();
					}}
				>
					<label>
						From
						<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
					</label>
					<label>
						To
						<input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
					</label>
					<button disabled={busy}>Apply filters</button>
				</form>
			)}
			{data &&
				(stocktaking ? (
					<>
						<form
							className="form"
							onSubmit={(e) => {
								e.preventDefault();
								void load({ action: 'count', batchId: batch, count: Number(count) });
							}}
						>
							<label>
								Batch
								<select required value={batch} onChange={(e) => setBatch(e.target.value)}>
									<option value="">Select batch</option>
									{data.batches.map((b) => (
										<option key={b.id} value={String(b.id)}>
											{b.medicine} · {b.batch} · {b.expiry}
										</option>
									))}
								</select>
							</label>
							<label>
								Physical count
								<input
									required
									type="number"
									min="0"
									max="1000000"
									value={count}
									onChange={(e) => setCount(e.target.value)}
								/>
							</label>
							<button disabled={busy}>Record count</button>
						</form>
						{data.counts
							.filter((x) => x.status === 'Pending')
							.map((x) => (
								<article className="request" key={x.id}>
									{x.medicine} · {x.batch} · Expected {x.expected} · Counted {x.count} · Difference{' '}
									{Number(x.count) - Number(x.expected)}{' '}
									<button
										disabled={busy}
										onClick={() => {
											const reason = window.prompt('Approval reason');
											if (reason && window.confirm('Authorise stock adjustment?'))
												void load({
													action: 'approve',
													id: x.id,
													batchId: x.batchId,
													reason,
													attested: true,
												});
										}}
									>
										Approve
									</button>{' '}
									<button
										disabled={busy}
										onClick={() => void load({ action: 'cancel', id: x.id, batchId: x.batchId })}
									>
										Cancel
									</button>
								</article>
							))}
						<Table rows={data.counts} name="Stocktake history" currency={data.currency} />
					</>
				) : (
					<Dashboard data={data} />
				))}
		</section>
	);
}
