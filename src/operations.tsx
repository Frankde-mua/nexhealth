import { Loading } from './loading';
import { MedicinePicker, Medicines } from './medicines';
import { InvoiceLines } from './invoice-lines';
import { DemoPayment } from './regional';
import React, { useEffect, useState } from 'react';
type Patient = { id: string; name: string; archived: boolean };
type Visit = {
	diagnoses?: { recordingId: string; code: string }[];
	scribes?: { id: string; draft: string }[];
	id: string;
	patientId: string;
	status: string;
	at: string;
};
type Item = {
	lines?: { tariffCode: string; description: string; icdCode: string; quantity: number; amountCents: number }[];
	id: string;
	currency?: string;
	patientId?: string;
	medication?: string;
	strength?: string;
	directions?: string;
	prescriber?: string;
	quantity?: number;
	batch?: string;
	expiry?: string;
	description?: string;
	amountCents?: number;
	paidCents?: number;
	status?: string;
};
type Movement = {
	batchId?: string;
	medicineCode?: string;
	batch?: string;
	previousBalance?: number;
	newBalance?: number;
	reference?: string;
	reason?: string;
	actor?: string;
	id: string;
	prescriptionId: string;
	quantity: number;
	kind: string;
	time: string;
};
type Data = {
	currency?: string;
	stock_movements?: Movement[];
	prescriptions: Item[];
	invoices: Item[];
	inventory: Item[];
};
async function downloadInvoice(id: string) {
	const r = await fetch(`/api/invoice-pdf?id=${encodeURIComponent(id)}`);
	if (!r.ok) throw Error('PDF unavailable');
	const url = URL.createObjectURL(await r.blob());
	const a = document.createElement('a');
	a.href = url;
	a.download = `invoice-${id}.pdf`;
	document.body.append(a);
	a.click();
	a.remove();
	setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export function Operations({
	page,
	patients,
	consultations,
	pharmacy = false,
}: {
	pharmacy?: boolean;
	page: string;
	patients: Patient[];
	consultations: Visit[];
}) {
	const [data, setData] = useState<Data>({ prescriptions: [], invoices: [], inventory: [] }),
		[error, setError] = useState(''),
		[busy, setBusy] = useState(false),
		[loading, setLoading] = useState(true),
		[pid, setPid] = useState(''),
		[draft, setDraft] = useState<any>(null),
		[visit, setVisit] = useState(''),
		[procedures, setProcedures] = useState(''),
		[modal, M] = useState(''),
		[revision, R] = useState(0);
	const call = async (a?: object) => {
		const r = await fetch(
			'/api/operations',
			a ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(a) } : undefined
		);
		const j = await r.json();
		if (!r.ok) throw Error(j.error);
		setData(j);
		return j;
	};
	useEffect(() => {
		call()
			.catch((e) => setError(String(e)))
			.finally(() => setLoading(false));
	}, []);
	const run = async (a: object) => {
		setBusy(true);
		setError('');
		try {
			const j = await call(a);
			if (j.savedInvoiceId) {
				try {
					await downloadInvoice(j.savedInvoiceId);
				} catch (e) {
					setError('Invoice saved. PDF download failed; use Download PDF below.');
				}
			}
			return true;
		} catch (e) {
			setError(String(e));
			return false;
		} finally {
			setBusy(false);
		}
	};
	const submit = (e: React.FormEvent<HTMLFormElement>, type: string) => {
		e.preventDefault();
		const f = Object.fromEntries(new FormData(e.currentTarget));
		void run({
			...f,
			type,
			patientId: pid,
			quantity: Number(f.quantity),
			amountCents: Math.round(Number(f.amount) * 100),
			delta: Number(f.delta),
			attested: f.attested === 'on',
		});
	};
	const field = (name: string, label: string, type = 'text') => (
		<label key={name}>
			{label}
			<input name={name} type={type} required step={type === 'number' ? 'any' : undefined} />
		</label>
	);
	const patient = (
		<label>
			Patient
			<select
				value={pid}
				onChange={(e) => {
					setPid(e.target.value);
					setDraft(null);
					setVisit('');
				}}
				required
			>
				<option value="">Select patient</option>
				{patients
					.filter((p) => !p.archived)
					.map((p) => (
						<option key={p.id} value={p.id}>
							{p.name}
						</option>
					))}
			</select>
		</label>
	);
	const name = (id?: string) => patients.find((p) => p.id === id)?.name || 'Patient';
	const money = (n = 0, currency = 'ZAR') => `${currency} ${(n / 100).toFixed(2)}`;
	if (loading)
		return (
			<section className="panel">
				<Loading label={`Loading ${page.toLowerCase()}…`} />
			</section>
		);
	return (
		<>
			<section className={page === 'Inventory' ? 'panel inventory-panel' : 'panel'}>
				<h2>{page === 'Inventory' ? (pharmacy ? 'Pharmacy Inventory' : 'Inventory Management') : page}</h2>
				{busy && <Loading label="Processing…" />}
				{error && <p role="alert">{error}</p>}
				{page === 'Prescriptions' ? (
					<>
						<p>Internal draft only. Review is not a legally signed prescription.</p>
						<form className="form" onSubmit={(e) => submit(e, 'ops.prescription')}>
							{patient}
							<label>
								Consultation
								<select name="consultationId" required>
									<option value="">Select consultation</option>
									{consultations
										.filter(
											(c) =>
												c.patientId === pid && ['in-progress', 'completed'].includes(c.status)
										)
										.map((c) => (
											<option key={c.id} value={c.id}>
												{c.at}
											</option>
										))}
								</select>
							</label>
							<MedicinePicker />
							{field('directions', 'Clinician-entered directions')}
							{field('quantity', 'Quantity', 'number')}
							{field('prescriber', 'Prescriber name')}
							<button disabled={busy}>Save draft</button>
						</form>
						{data.prescriptions.map((x) => (
							<article className="request" key={x.id}>
								<h3>
									{name(x.patientId)} · {x.medication} {x.strength}
								</h3>
								<p>
									{x.directions} · {x.quantity} · {x.status}
								</p>
								{x.status === 'draft' && (
									<form
										onSubmit={(e) => {
											e.preventDefault();
											void run({ type: 'ops.review', id: x.id, attested: true });
										}}
									>
										<label>
											<input type="checkbox" required /> Licensed clinician review attested
										</label>
										<button disabled={busy}>Record review</button>
									</form>
								)}
								{x.status === 'reviewed' && (
									<>
										<form
											className="form"
											onSubmit={(e) => {
												e.preventDefault();
												const f = new FormData(e.currentTarget);
												void run({
													type: 'ops.issueStock',
													id: x.id,
													batchId: f.get('batchId'),
													quantity: Number(f.get('quantity')),
													attested: true,
												});
											}}
										>
											<label>
												Matching stock batch
												<select name="batchId" required>
													<option value="">Select batch</option>
													{data.inventory
														.filter(
															(b) =>
																b.medication?.trim().toLowerCase() ===
																	x.medication?.trim().toLowerCase() &&
																b.strength?.trim().toLowerCase() ===
																	x.strength?.trim().toLowerCase()
														)
														.map((b) => (
															<option key={b.id} value={b.id}>
																{b.batch} · {b.quantity} units
															</option>
														))}
												</select>
											</label>
											{field('quantity', 'Actual quantity handed over', 'number')}
											<label>
												<input type="checkbox" required /> Actual lawful handover verified
											</label>
											<button disabled={busy}>Record stock handover</button>
										</form>
										<form
											className="form"
											onSubmit={(e) => {
												e.preventDefault();
												const f = new FormData(e.currentTarget);
												void run({
													type: 'ops.requestStock',
													id: x.id,
													kind: f.get('kind'),
													quantity: Number(f.get('quantity')),
													location: f.get('location'),
													urgency: f.get('urgency'),
													attested: true,
												});
											}}
										>
											<label>
												Supply route
												<select name="kind">
													<option value="donation">Donation</option>
													<option value="purchase">Purchase</option>
												</select>
											</label>
											{field('quantity', 'Requested quantity', 'number')}
											{field('location', 'Collection area (no patient details)')}
											<label>
												Urgency
												<select name="urgency">
													<option>Routine</option>
													<option>Urgent</option>
													<option>Critical</option>
												</select>
											</label>
											<label>
												<input type="checkbox" required /> Authorized medication request
											</label>
											<button disabled={busy}>Create linked request</button>
										</form>
										{data.stock_movements
											?.filter((m) => m.prescriptionId === x.id)
											.map((m) => (
												<p key={m.id}>
													{m.kind} · {m.quantity} units · {m.time}
												</p>
											))}
									</>
								)}
								{x.status !== 'cancelled' && (
									<form
										onSubmit={(e) => {
											e.preventDefault();
											void run({
												type: 'ops.cancel',
												id: x.id,
												reason: new FormData(e.currentTarget).get('reason'),
											});
										}}
									>
										{field('reason', 'Cancellation reason')}
										<button disabled={busy}>Cancel draft / review</button>
									</form>
								)}
							</article>
						))}
					</>
				) : page === 'Billing' ? (
					<>
						{patient}
						<details className="request consultation-billing">
							<summary>Prepare invoice from approved consultation</summary>
							<div className="consultation-billing-body">
								<label>
									Approved consultation
									<select
										value={visit}
										onChange={(e) => {
											setVisit(e.target.value);
											setDraft(null);
										}}
									>
										<option value="">Select consultation</option>
										{consultations
											.filter(
												(c) =>
													c.patientId === pid &&
													c.diagnoses?.length &&
													['in-progress', 'completed'].includes(c.status)
											)
											.map((c) => (
												<option key={c.id} value={c.id}>
													{new Date(c.at).toLocaleString()}
												</option>
											))}
									</select>
								</label>
								<details>
									<summary>Source clinical draft</summary>
									<p style={{ whiteSpace: 'pre-wrap' }}>
										{
											consultations
												.find((c) => c.id === visit)
												?.scribes?.find(
													(r) =>
														r.id ===
														consultations.find((c) => c.id === visit)?.diagnoses?.at(-1)
															?.recordingId
												)?.draft
										}
									</p>
								</details>
								<label>
									Confirmed performed procedures
									<textarea
										rows={2}
										value={procedures}
										onChange={(e) => setProcedures(e.target.value)}
										placeholder="Confirmed performed procedures, one per line"
									/>
								</label>
								<div className="consultation-billing-actions">
									<button
										type="button"
										disabled={!visit || !procedures.trim() || busy}
										onClick={async () => {
											if (!confirm('Confirm these procedures were performed and are billable?'))
												return;
											setBusy(true);
											setError('');
											try {
												const r = await fetch('/api/billing-draft', {
													method: 'POST',
													headers: { 'Content-Type': 'application/json' },
													body: JSON.stringify({
														id: visit,
														patientId: pid,
														procedures: procedures.split('\n').filter((x) => x.trim()),
														attested: true,
													}),
												});
												const j = await r.json();
												if (!r.ok) throw Error(j.error);
												setDraft({ ...j, key: crypto.randomUUID() });
											} catch (e) {
												setError(String(e));
											} finally {
												setBusy(false);
											}
										}}
									>
										Prepare draft invoice
									</button>
								</div>
								{draft && <p>Review all lines. Unmatched procedures require tariff selection.</p>}
							</div>
						</details>
						<InvoiceLines
							key={draft?.key || pid}
							patientId={pid}
							busy={busy}
							save={async (a) => {
								const ok = await run(a);
								if (ok) {
									setDraft(null);
									setVisit('');
									setProcedures('');
								}
								return ok;
							}}
							currency={data.currency}
							initial={draft?.lines}
							consultationId={draft?.consultationId}
						/>
						{data.invoices.map((x) => (
							<article className="request" key={x.id}>
								<h3>
									{name(x.patientId)} · {x.description}
								</h3>
								<button
									type="button"
									onClick={() => downloadInvoice(x.id).catch((e) => setError(String(e)))}
								>
									Download PDF
								</button>
								<div>
									{x.lines?.map((l, i) => (
										<p key={i}>
											{l.tariffCode} · {l.description} · {l.icdCode} · {l.quantity} × ·{' '}
											{money(l.amountCents, x.currency)}
										</p>
									))}
								</div>
								<p>
									{money(x.amountCents, x.currency)} · Paid {money(x.paidCents, x.currency)} ·{' '}
									{x.status}
								</p>
								{x.status === 'open' && (
									<DemoPayment
										invoiceId={x.id}
										balance={(x.amountCents || 0) - (x.paidCents || 0)}
										currency={x.currency || 'ZAR'}
									/>
								)}{' '}
								{x.status === 'open' && (
									<form
										className="form"
										onSubmit={(e) => {
											e.preventDefault();
											const f = new FormData(e.currentTarget);
											void run({
												type: 'ops.payment',
												id: x.id,
												amountCents: Math.round(Number(f.get('amount')) * 100),
												reference: f.get('reference'),
											});
										}}
									>
										{field('amount', 'Received amount ' + (x.currency || 'ZAR'), 'number')}
										{field('reference', 'Payment reference')}
										<button disabled={busy}>Record payment</button>
									</form>
								)}
							</article>
						))}
					</>
				) : (
					<>
						<p>Receive medicines and manage registered stock batches.</p>
						<div className="inventory-summary">
							<div>
								<small>Registered batches</small>
								<strong>{data.inventory.length}</strong>
							</div>
							<div>
								<small>Medicines in stock</small>
								<strong>
									{
										new Set(
											data.inventory
												.filter(
													(x) =>
														(x.quantity || 0) > 0 &&
														!!x.expiry &&
														x.expiry > new Date().toISOString().slice(0, 10)
												)
												.map((x) => x.medication + '|' + x.strength)
										).size
									}
								</strong>
							</div>
						</div>
						<div className="form">
							<button onClick={() => M('receive')}>Receive stock</button>
							<button onClick={() => M('new')}>New medicine</button>
							<button onClick={() => M('issue')}>Issue stock</button>
							<button onClick={() => M('adjust')}>Stock adjustment</button>
							<button onClick={() => M('history')}>Stock history</button>
						</div>
						{modal && (
							<div className="agent-overlay">
								<section className="panel agent-dialog" role="dialog" aria-modal="true">
									<h3>
										{modal === 'receive'
											? 'Receive stock'
											: modal === 'new'
												? 'New medicine'
												: modal === 'issue'
													? 'Issue stock'
													: modal === 'adjust'
														? 'Stock adjustment'
														: 'Stock history'}
									</h3>
									{error && <p role="alert">{error}</p>}
									{modal === 'receive' ? (
										<form
											onSubmit={async (e) => {
												e.preventDefault();
												const f = Object.fromEntries(new FormData(e.currentTarget));
												if (
													await run({
														...f,
														type: 'ops.stock',
														quantity: Number(f.quantity),
														attested: true,
													})
												) {
													M('');
													R((v) => v + 1);
												}
											}}
										>
											<MedicinePicker />
											{field('batch', 'Batch')}
											{field('expiry', 'Expiry', 'date')}
											{field('quantity', 'Quantity', 'number')}
											{field('supplier', 'Supplier')}
											{field('reference', 'Delivery reference')}
											<label>
												<input type="checkbox" required /> Physical receipt verified
											</label>
											<button disabled={busy}>Confirm receipt</button>
										</form>
									) : modal === 'new' ? (
										<form
											onSubmit={async (e) => {
												e.preventDefault();
												const f = Object.fromEntries(new FormData(e.currentTarget));
												setBusy(true);
												setError('');
												try {
													const r = await fetch('/api/medicines', {
														method: 'POST',
														headers: { 'Content-Type': 'application/json' },
														body: JSON.stringify(f),
													});
													const j = await r.json();
													if (!r.ok) throw Error(j.error);
													R((v) => v + 1);
													M('');
												} catch (e) {
													setError(String(e));
												} finally {
													setBusy(false);
												}
											}}
										>
											{field('english', 'English description')}
											{['nappi', 'packsize', 'strength', 'fee'].map((k) => (
												<label key={k}>
													{k === 'nappi' ? 'NAPPI Code' : k}
													<input name={k} />
												</label>
											))}
											<button disabled={busy}>Save medicine</button>
										</form>
									) : modal === 'issue' || modal === 'adjust' ? (
										<form
											onSubmit={async (e) => {
												e.preventDefault();
												const f = new FormData(e.currentTarget);
												if (
													await run({
														type: modal === 'issue' ? 'ops.issueInventory' : 'ops.adjust',
														id: f.get('id'),
														quantity: Number(f.get('quantity')),
														delta: Number(f.get('quantity')),
														reference: f.get('reference'),
														reason: f.get('reference'),
														attested: true,
													})
												) {
													M('');
													R((v) => v + 1);
												}
											}}
										>
											<label>
												Stock batch
												<select name="id" required>
													<option value="">Select batch</option>
													{data.inventory.map((b) => (
														<option key={b.id} value={b.id}>
															{b.medication} · {b.batch} · {b.quantity} units · {b.expiry}
														</option>
													))}
												</select>
											</label>
											{field(
												'quantity',
												modal === 'issue' ? 'Quantity issued' : 'Quantity change (+/-)',
												'number'
											)}
											{field(
												'reference',
												modal === 'issue' ? 'Authorised issue reference' : 'Adjustment reason'
											)}
											<label>
												<input type="checkbox" required /> Confirm actual stock movement
											</label>
											<button disabled={busy}>Confirm</button>
										</form>
									) : (
										<div className="medicine-scroll">
											<table className="medicine-table">
												<thead>
													<tr>
														{[
															'Date',
															'Medicine / batch',
															'Movement',
															'Quantity',
															'Previous batch balance',
															'New batch balance',
															'Reference',
															'Actor',
														].map((h) => (
															<th key={h}>{h}</th>
														))}
													</tr>
												</thead>
												<tbody>
													{data.stock_movements
														?.slice()
														.reverse()
														.map((m) => (
															<tr key={m.id}>
																<td>{m.time}</td>
																<td>
																	{m.medicineCode ||
																		data.inventory.find((b) => b.id === m.batchId)
																			?.medication}{' '}
																	/{' '}
																	{m.batch ||
																		data.inventory.find((b) => b.id === m.batchId)
																			?.batch}
																</td>
																<td>{m.kind}</td>
																<td>{m.quantity}</td>
																<td>{m.previousBalance ?? 'Not recorded'}</td>
																<td>{m.newBalance ?? 'Not recorded'}</td>
																<td>{m.reference || m.reason || '—'}</td>
																<td>{m.actor}</td>
															</tr>
														))}
												</tbody>
											</table>
										</div>
									)}
									{busy && <Loading label="Processing…" />}
									<button type="button" disabled={busy} onClick={() => M('')}>
										Close
									</button>
								</section>
							</div>
						)}
					</>
				)}
			</section>
			{page === 'Inventory' && (
				<Medicines
					pharmacy={pharmacy}
					revision={revision + ':' + data.inventory.map((x) => x.id + ':' + x.quantity).join('|')}
				/>
			)}
		</>
	);
}
