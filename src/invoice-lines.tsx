import { MedicineLookup } from './medicine-lookup';
import { Loading } from './loading';
import React, { useState } from 'react';
import { maintenanceCall, Entry } from './maintenance';
type Line = {
	key: string;
	tariffId: string;
	icdId: string;
	procedure: string;
	diagnosis: string;
	date: string;
	materials: string;
	quantity: number;
	fee: string;
	discount: string;
	narrative: string;
};
const today = () => new Date().toLocaleDateString('en-CA');
const blank = (): Line => ({
	key: crypto.randomUUID(),
	tariffId: '',
	icdId: '',
	procedure: '',
	diagnosis: '',
	date: today(),
	materials: '',
	quantity: 1,
	fee: '',
	discount: '0',
	narrative: '',
});
const gross = (l: Line) => Math.round(Number(l.fee) * 100) * l.quantity;
const net = (l: Line) => Math.round((gross(l) * (10000 - Math.round(Number(l.discount) * 100))) / 10000);
export function InvoiceLines({
	patientId,
	busy,
	save,
	currency = 'ZAR',
	initial,
	consultationId,
}: {
	patientId: string;
	busy: boolean;
	save: (a: object) => Promise<boolean>;
	currency?: string;
	initial?: Omit<Line, 'key'>[];
	consultationId?: string;
}) {
	const [lines, L] = useState(initial?.map((x) => ({ ...x, key: crypto.randomUUID() })) || [blank()]),
		[active, A] = useState(0),
		[picker, P] = useState<{ i: number; kind: string } | null>(null),
		[q, Q] = useState(''),
		[results, R] = useState<Entry[]>([]),
		[offset, O] = useState(0),
		[count, C] = useState(0),
		[searched, S] = useState(''),
		[err, E] = useState(''),
		[loading, B] = useState(false);
	const change = (i: number, p: Partial<Line>) => L((old) => old.map((x, j) => (i === j ? { ...x, ...p } : x)));
	const search = async (kind: string, query: string, page = 0) => {
		B(true);
		E('');
		try {
			const data = await maintenanceCall({ action: 'list', kind, q: query, offset: page, activeOnly: true });
			R(data.rows);
			O(page);
			C(data.total);
			S(query);
		} catch (e) {
			E(String(e));
		} finally {
			B(false);
		}
	};
	const open = (i: number, kind: string) => {
		A(i);
		P({ i, kind });
		Q('');
		R([]);
		O(0);
		C(0);
		S('');
		E('');
		void search(kind, '');
	};
	const money = (n: number) => `${currency} ${(n / 100).toFixed(2)}`;
	const total = lines.reduce((n, l) => n + net(l), 0),
		subtotal = lines.reduce((n, l) => n + gross(l), 0);
	return (
		<form
			className="invoice-editor"
			onSubmit={async (e) => {
				e.preventDefault();
				if (
					await save({
						type: 'ops.invoice',
						patientId,
						consultationId,
						lines: lines.map(({ key, procedure, diagnosis, fee, discount, ...x }) => ({
							...x,
							feeCents: Math.round(Number(fee) * 100),
							discountBps: Math.round(Number(discount) * 100),
						})),
					})
				) {
					L([blank()]);
					A(0);
				}
			}}
		>
			<div className="invoice-toolbar">
				<button
					type="button"
					disabled={busy || lines.length >= 50}
					onClick={() => {
						A(lines.length);
						L((old) => [...old, blank()]);
					}}
				>
					▤ New line
				</button>
				<button
					type="button"
					disabled={busy || lines.length === 1}
					onClick={() => {
						L((old) => old.filter((_, i) => i !== active));
						A(Math.max(0, active - 1));
					}}
				>
					♜ Delete line
				</button>
				<button
					type="button"
					disabled={busy || lines.length >= 50}
					onClick={() => {
						L((old) => [...old, { ...old[active], key: crypto.randomUUID() }]);
						A(lines.length);
					}}
				>
					▢ Duplicate
				</button>
				<strong>INVOICE</strong>
			</div>
			<div className="invoice-scroll">
				<table className="invoice-grid">
					<colgroup>
						{[30, 132, 105, 105, 120, 65, 260, 100, 80, 110].map((w, i) => (
							<col key={i} style={{ width: w }} />
						))}
					</colgroup>
					<thead>
						<tr>
							{[
								'',
								'Date',
								'Procedure',
								'Diagnosis',
								'Materials',
								'Qty',
								'Narrative',
								'Fee',
								'Disc %',
								'Total',
							].map((h, i) => (
								<th key={i}>{h}</th>
							))}
						</tr>
					</thead>
					<tbody>
						{lines.map((l, i) => (
							<tr key={l.key} className={i === active ? 'selected' : ''} onFocus={() => A(i)}>
								<td>
									<button
										type="button"
										className="line-select"
										aria-label={`Select line ${i + 1}`}
										onClick={() => A(i)}
									>
										{active === i ? '◉' : '○'}
									</button>
								</td>
								<td>
									<input
										aria-label="Date"
										type="date"
										required
										value={l.date}
										onChange={(e) => change(i, { date: e.target.value })}
									/>
								</td>
								<td>
									<button
										type="button"
										className="lookup-cell"
										onClick={() => open(i, 'tariff')}
										title={l.procedure}
									>
										{l.procedure || 'Select'} <span>…</span>
									</button>
								</td>
								<td>
									<button
										type="button"
										className="lookup-cell"
										onClick={() => open(i, 'icd')}
										title={l.diagnosis}
									>
										{l.diagnosis || 'ICD-10'} <span>…</span>
									</button>
								</td>
								<td>
									<input
										aria-label="Materials"
										maxLength={120}
										value={l.materials}
										onChange={(e) => change(i, { materials: e.target.value })}
									/>
									<button
										type="button"
										className="lookup-cell"
										onClick={() => {
											A(i);
											P({ i, kind: 'medicine' });
										}}
									>
										Medicine …
									</button>
								</td>
								<td>
									<input
										aria-label="Quantity"
										type="number"
										min="1"
										max="1000"
										required
										value={l.quantity}
										onChange={(e) => change(i, { quantity: Number(e.target.value) })}
									/>
								</td>
								<td>
									<input
										aria-label="Narrative"
										required
										maxLength={1000}
										value={l.narrative}
										onChange={(e) => change(i, { narrative: e.target.value })}
									/>
								</td>
								<td>
									<input
										aria-label="Fee"
										type="number"
										min="0"
										step="0.01"
										required
										value={l.fee}
										onChange={(e) => change(i, { fee: e.target.value })}
									/>
								</td>
								<td>
									<input
										aria-label="Discount percent"
										type="number"
										min="0"
										max="100"
										step="0.01"
										required
										value={l.discount}
										onChange={(e) => change(i, { discount: e.target.value })}
									/>
								</td>
								<td className="line-total">{(net(l) / 100).toFixed(2)}</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>
			<div className="invoice-summary">
				<div>
					Invoice lines <strong>{lines.length}</strong>
				</div>
				<div>
					Subtotal <strong>{money(subtotal)}</strong>
				</div>
				<div>
					Discount <strong>{money(subtotal - total)}</strong>
				</div>
				<div className="invoice-grand">
					Invoice total <strong>{money(total)}</strong>
				</div>
			</div>
			<button
				disabled={
					busy || !patientId || lines.some((l) => !l.tariffId || !l.icdId || l.fee === '') || total <= 0
				}
			>
				Save invoice &amp; download PDF
			</button>
			{picker?.kind === 'medicine' && (
				<MedicineLookup
					close={() => P(null)}
					pick={(m) => {
						change(picker.i, { materials: (m.code + ' ' + m.english).slice(0, 120) });
						P(null);
					}}
				/>
			)}
			{picker && picker.kind !== 'medicine' && (
				<div
					className="invoice-overlay"
					onKeyDown={(e) => {
						if (e.key === 'Escape') P(null);
					}}
				>
					<section role="dialog" aria-modal="true" aria-label="Catalogue lookup" className="invoice-dialog">
						<header>
							<h2>{picker.kind === 'tariff' ? 'Select procedure' : 'Select ICD-10'}</h2>
							<button type="button" onClick={() => P(null)}>
								Close
							</button>
						</header>
						<div className="filters">
							<input
								autoFocus
								placeholder="Search code or description"
								value={q}
								onChange={(e) => Q(e.target.value)}
								onKeyDown={(e) => {
									if (e.key === 'Enter') {
										e.preventDefault();
										void search(picker.kind, q);
									}
								}}
							/>
							<button type="button" disabled={loading} onClick={() => search(picker.kind, q)}>
								Search
							</button>
						</div>
						{err && <p role="alert">{err}</p>}
						{loading && <Loading label="Loading catalogue…" />}
						<div className="lookup-results" aria-busy={loading}>
							{results.map((r) => (
								<button
									type="button"
									key={r.id}
									disabled={loading}
									onClick={() => {
										change(
											picker.i,
											picker.kind === 'tariff'
												? {
														tariffId: r.id,
														procedure: r.code,
														narrative: r.description,
														fee: r.feeCents == null ? '' : String(r.feeCents / 100),
													}
												: { icdId: r.id, diagnosis: r.code }
										);
										P(null);
									}}
								>
									<b>{r.code}</b> {r.description}
								</button>
							))}
						</div>
						<p aria-live="polite">
							Showing {count ? offset + 1 : 0}–{Math.min(offset + 10, count)} of {count} results
						</p>
						<button
							type="button"
							disabled={loading || offset === 0}
							onClick={() => search(picker.kind, searched, Math.max(0, offset - 10))}
						>
							Previous
						</button>{' '}
						<button
							type="button"
							disabled={loading || offset + 10 >= count}
							onClick={() => search(picker.kind, searched, offset + 10)}
						>
							Next
						</button>
					</section>
				</div>
			)}
		</form>
	);
}
