import React, { useEffect, useState } from 'react';
import { MedicineLookup } from './medicine-lookup';
import { Medicine } from './medicines';
import { Loading } from './loading';
type Customer = { id: string; name: string; email: string; phone: string };
type Batch = { id: string; medicineCode: string; batch: string; expiry: string; quantity: number };
type Sale = {
	id: string;
	customerName: string;
	issuedAt: string;
	currency: string;
	amountCents: number;
	paidCents: number;
	status: string;
	lines: { description: string; quantity: number; batch: string }[];
};
type Data = {
	customers: Customer[];
	batches: Batch[];
	sales: Sale[];
	currency: string;
	vatSettings?: { vatRate?: number; vatMode?: string; vatNumber?: string };
};
type Line = { batchId: string; quantity: number; expectedPrice: number; description: string };
export function PharmacySales() {
	const [data, D] = useState<Data>({ customers: [], batches: [], sales: [], currency: 'ZAR' }),
		[busy, B] = useState(true),
		[error, E] = useState(''),
		[customer, C] = useState(''),
		[edit, Edit] = useState<Partial<Customer> | null>(null),
		[lines, L] = useState<Line[]>([]),
		[lookup, Q] = useState(false),
		[medicine, M] = useState<Medicine | null>(null),
		[request, R] = useState(() => crypto.randomUUID()),
		[payment, P] = useState<Sale | null>(null),
		[credit, K] = useState<Sale | null>(null);
	async function run(a?: object) {
		B(true);
		E('');
		try {
			const r = await fetch(
				'/api/pharmacy-sales',
				a
					? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(a) }
					: undefined
			);
			const j = await r.json();
			if (!r.ok) throw Error(j.error || 'Request failed');
			D(j);
			Edit(null);
			P(null);
			K(null);
			if (j.savedId) {
				L([]);
				R(crypto.randomUUID());
				const link = document.createElement('a');
				link.href = '/api/pharmacy-sale-pdf?id=' + encodeURIComponent(j.savedId);
				link.click();
			}
		} catch (e) {
			E(String(e));
		} finally {
			B(false);
		}
	}
	useEffect(() => {
		void run();
	}, []);
	const gross = (n: number) =>
		data.vatSettings?.vatNumber && data.vatSettings.vatMode === 'exclusive'
			? n + Math.round((n * (data.vatSettings.vatRate ?? 15)) / 100)
			: n;
	const money = (n: number, c = data.currency) => c + ' ' + (n / 100).toFixed(2);
	return (
		<section className="panel">
			<h2>Pharmacy Sales &amp; Billing</h2>
			{busy && <Loading label="Processing pharmacy sales…" />}
			{error && <p role="alert">{error}</p>}
			<label>
				Customer
				<select value={customer} onChange={(e) => C(e.target.value)}>
					<option value="">Walk-in customer</option>
					{data.customers.map((c) => (
						<option key={c.id} value={c.id}>
							{c.name}
						</option>
					))}
				</select>
			</label>
			<button disabled={busy} onClick={() => Edit({})}>
				New customer
			</button>{' '}
			<button
				disabled={busy || !customer}
				onClick={() => Edit(data.customers.find((c) => c.id === customer) || null)}
			>
				Edit customer
			</button>{' '}
			<button disabled={busy} onClick={() => Q(true)}>
				Add medicine
			</button>
			<div className="medicine-scroll">
				<table className="medicine-table">
					<thead>
						<tr>
							<th>Medicine</th>
							<th>Batch</th>
							<th>Quantity</th>
							<th>Unit price</th>
							<th>Total</th>
							<th>Action</th>
						</tr>
					</thead>
					<tbody>
						{lines.map((l, i) => (
							<tr key={i}>
								<td>{l.description}</td>
								<td>{data.batches.find((b) => b.id === l.batchId)?.batch}</td>
								<td>{l.quantity}</td>
								<td>{money(l.expectedPrice)}</td>
								<td>{money(l.quantity * l.expectedPrice)}</td>
								<td>
									<button disabled={busy} onClick={() => L(lines.filter((_, j) => j !== i))}>
										Remove
									</button>
								</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>
			<h3>Total: {money(gross(lines.reduce((n, l) => n + l.quantity * l.expectedPrice, 0)))}</h3>
			<button
				disabled={busy || !lines.length}
				onClick={() => {
					if (confirm('Confirm authorised sale and physical release of medication?'))
						void run({ action: 'sale', customerId: customer, requestId: request, lines, attested: true });
				}}
			>
				Confirm sale &amp; invoice
			</button>
			<h3>Sales history</h3>
			<button disabled={busy} onClick={() => run()}>
				Refresh
			</button>
			<div className="medicine-scroll">
				<table className="medicine-table">
					<thead>
						<tr>
							{['Date', 'Customer', 'Total', 'Balance', 'Status', 'Actions'].map((h) => (
								<th key={h}>{h}</th>
							))}
						</tr>
					</thead>
					<tbody>
						{data.sales.map((s) => (
							<tr key={s.id}>
								<td>{s.issuedAt.slice(0, 10)}</td>
								<td>{s.customerName}</td>
								<td>{money(s.amountCents, s.currency)}</td>
								<td>{money(s.status === 'credited' ? 0 : s.amountCents - s.paidCents, s.currency)}</td>
								<td>{s.status}</td>
								<td>
									<a href={'/api/pharmacy-sale-pdf?id=' + encodeURIComponent(s.id)}>PDF</a>{' '}
									{s.status === 'open' && (
										<button disabled={busy} onClick={() => P(s)}>
											Payment
										</button>
									)}{' '}
									{s.status === 'open' && !s.paidCents && (
										<button disabled={busy} onClick={() => K(s)}>
											Credit invoice
										</button>
									)}
									<details>
										<summary>Items</summary>
										{s.lines.map((l, i) => (
											<p key={i}>
												{l.description} · {l.quantity} · Batch {l.batch}
											</p>
										))}
									</details>
								</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>
			{lookup && (
				<MedicineLookup
					close={() => Q(false)}
					pick={(m) => {
						M(m);
						Q(false);
					}}
				/>
			)}
			{medicine && (
				<div className="invoice-overlay">
					<form
						className="invoice-dialog"
						onSubmit={(e) => {
							e.preventDefault();
							const f = new FormData(e.currentTarget);
							if (medicine.selling_cents == null) return;
							L([
								...lines,
								{
									batchId: String(f.get('batch')),
									quantity: Number(f.get('quantity')),
									expectedPrice: medicine.selling_cents,
									description: medicine.english,
								},
							]);
							M(null);
						}}
					>
						<h3>{medicine.english}</h3>
						<p>
							{medicine.selling_cents == null
								? 'Set selling price in Inventory first.'
								: money(medicine.selling_cents)}
						</p>
						<label>
							Batch
							<select name="batch" required>
								<option value="">Select batch</option>
								{data.batches
									.filter(
										(b) =>
											b.medicineCode === medicine.code &&
											b.quantity > 0 &&
											b.expiry > new Date().toISOString().slice(0, 10)
									)
									.map((b) => (
										<option key={b.id} value={b.id}>
											{b.batch} · {b.quantity} available · {b.expiry}
										</option>
									))}
							</select>
						</label>
						<label>
							Quantity
							<input name="quantity" type="number" min="1" max="1000000" required />
						</label>
						<button disabled={medicine.selling_cents == null}>Add line</button>
						<button type="button" onClick={() => M(null)}>
							Cancel
						</button>
					</form>
				</div>
			)}
			{edit && (
				<div className="invoice-overlay">
					<form
						className="invoice-dialog"
						onSubmit={(e) => {
							e.preventDefault();
							void run({
								action: 'customer',
								id: edit.id,
								...Object.fromEntries(new FormData(e.currentTarget)),
							});
						}}
					>
						<h3>Customer details</h3>
						{(['name', 'email', 'phone'] as const).map((k) => (
							<label key={k}>
								{k}
								<input name={k} defaultValue={edit[k] || ''} required={k === 'name'} />
							</label>
						))}
						<button disabled={busy}>Save</button>
						<button type="button" onClick={() => Edit(null)}>
							Cancel
						</button>
					</form>
				</div>
			)}
			{payment && (
				<div className="invoice-overlay">
					<form
						className="invoice-dialog"
						onSubmit={(e) => {
							e.preventDefault();
							const f = new FormData(e.currentTarget);
							void run({
								action: 'payment',
								id: payment.id,
								amountCents: Math.round(Number(f.get('amount')) * 100),
								method: f.get('method'),
								reference: f.get('reference'),
							});
						}}
					>
						<h3>Record payment</h3>
						<label>
							Amount
							<input
								name="amount"
								type="number"
								min="0.01"
								step="0.01"
								max={(payment.amountCents - payment.paidCents) / 100}
								required
							/>
						</label>
						<label>
							Method
							<select name="method">
								<option>Cash</option>
								<option>Card</option>
								<option>EFT</option>
							</select>
						</label>
						<label>
							Reference
							<input name="reference" required />
						</label>
						<button disabled={busy}>Record</button>
						<button type="button" onClick={() => P(null)}>
							Cancel
						</button>
					</form>
				</div>
			)}
			{credit && (
				<div className="invoice-overlay">
					<form
						className="invoice-dialog"
						onSubmit={(e) => {
							e.preventDefault();
							const f = new FormData(e.currentTarget);
							void run({
								action: 'credit',
								id: credit.id,
								reason: f.get('reason'),
								attested: f.get('attested') === 'on',
							});
						}}
					>
						<h3>Credit unpaid invoice</h3>
						<p>Financial credit only. No medicine is returned to available stock.</p>
						<label>
							Reason
							<input name="reason" required />
						</label>
						<label>
							<input type="checkbox" name="attested" required /> Authorised credit
						</label>
						<button disabled={busy}>Confirm credit</button>
						<button type="button" onClick={() => K(null)}>
							Cancel
						</button>
					</form>
				</div>
			)}
		</section>
	);
}
