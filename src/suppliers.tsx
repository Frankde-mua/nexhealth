import React, { useEffect, useState } from 'react';
import { MedicineLookup } from './medicine-lookup';
import { Medicine } from './medicines';
import { Loading } from './loading';
type Supplier = { id: string; name: string; email: string; phone: string; address: string };
type Order = {
	id: string;
	supplierName: string;
	medication: string;
	medicineCode: string;
	quantity: number;
	received: number;
	status: string;
	receipts: { receiptId: string; invoice: string; quantity: number; batch: string; expiry: string; time: string }[];
};
type Data = { suppliers: Supplier[]; orders: Order[] };
export function Suppliers({ ordersPage }: { ordersPage: boolean }) {
	const [data, D] = useState<Data>({ suppliers: [], orders: [] }),
		[busy, B] = useState(true),
		[error, E] = useState(''),
		[form, F] = useState<'supplier' | 'order' | 'receipt' | null>(null),
		[supplier, S] = useState<Partial<Supplier>>({}),
		[order, O] = useState<Order | null>(null),
		[medicine, M] = useState<Medicine | null>(null),
		[lookup, L] = useState(false),
		[receiptId, R] = useState('');
	async function run(a?: object) {
		B(true);
		E('');
		try {
			const r = await fetch(
				'/api/suppliers',
				a
					? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(a) }
					: undefined
			);
			const j = await r.json();
			if (!r.ok) throw Error(j.error || 'Request failed');
			D(j);
			F(null);
		} catch (e) {
			E(e instanceof Error ? e.message : 'Request failed');
		} finally {
			B(false);
		}
	}
	useEffect(() => {
		void run();
	}, []);
	return (
		<section className="panel">
			<h2>{ordersPage ? 'Supplier purchase orders' : 'Suppliers'}</h2>
			{busy && <Loading label="Loading supplier records…" />}
			{error && <p role="alert">{error}</p>}
			<button
				disabled={busy}
				onClick={() => {
					S({});
					M(null);
					F(ordersPage ? 'order' : 'supplier');
				}}
			>
				{ordersPage ? 'New purchase order' : 'New supplier'}
			</button>{' '}
			<button disabled={busy} onClick={() => run()}>
				Refresh
			</button>
			{!ordersPage ? (
				<div className="medicine-scroll">
					<table className="medicine-table">
						<thead>
							<tr>
								<th>Name</th>
								<th>Email</th>
								<th>Phone</th>
								<th>Address</th>
								<th>Actions</th>
							</tr>
						</thead>
						<tbody>
							{data.suppliers.map((s) => (
								<tr key={s.id}>
									<td>{s.name}</td>
									<td>{s.email}</td>
									<td>{s.phone}</td>
									<td>{s.address}</td>
									<td>
										<button
											disabled={busy}
											onClick={() => {
												S(s);
												F('supplier');
											}}
										>
											Edit
										</button>
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			) : (
				<div className="medicine-scroll">
					<table className="medicine-table">
						<thead>
							<tr>
								{[
									'Supplier',
									'Medicine',
									'Ordered',
									'Received',
									'Outstanding',
									'Status',
									'Actions',
								].map((x) => (
									<th key={x}>{x}</th>
								))}
							</tr>
						</thead>
						<tbody>
							{data.orders.map((o) => (
								<tr key={o.id}>
									<td>{o.supplierName}</td>
									<td>{o.medication}</td>
									<td>{o.quantity}</td>
									<td>{o.received}</td>
									<td>{o.status === 'Cancelled' ? 0 : o.quantity - o.received}</td>
									<td>{o.status}</td>
									<td>
										{o.status === 'Draft' && (
											<button disabled={busy} onClick={() => run({ action: 'place', id: o.id })}>
												Place order
											</button>
										)}
										{['Ordered', 'Partially Received'].includes(o.status) && (
											<button
												disabled={busy}
												onClick={() => {
													O(o);
													R(crypto.randomUUID());
													F('receipt');
												}}
											>
												Receive stock
											</button>
										)}
										{['Draft', 'Ordered', 'Partially Received'].includes(o.status) && (
											<button
												disabled={busy}
												onClick={() => {
													if (confirm('Cancel outstanding order quantity?'))
														void run({ action: 'cancel', id: o.id });
												}}
											>
												Cancel
											</button>
										)}
										<details>
											<summary>Receipt history</summary>
											{o.receipts.map((r) => (
												<p key={r.receiptId}>
													{r.time.slice(0, 10)} · {r.invoice} · {r.quantity} units · Batch{' '}
													{r.batch} · Expiry {r.expiry}
												</p>
											))}
										</details>
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			)}
			{form && (
				<div className="invoice-overlay">
					<section className="invoice-dialog" role="dialog" aria-modal="true">
						<header>
							<h2>
								{form === 'supplier'
									? 'Supplier details'
									: form === 'order'
										? 'New purchase order'
										: 'Confirm supplier delivery'}
							</h2>
							<button disabled={busy} onClick={() => F(null)}>
								Close
							</button>
						</header>
						{error && <p role="alert">{error}</p>}
						<form
							onSubmit={(e) => {
								e.preventDefault();
								const f = Object.fromEntries(new FormData(e.currentTarget));
								if (form === 'supplier') void run({ action: 'saveSupplier', id: supplier.id, ...f });
								else if (form === 'order')
									void run({
										action: 'createOrder',
										supplierId: f.supplierId,
										medicineCode: medicine?.code,
										quantity: Number(f.quantity),
									});
								else if (order)
									void run({
										action: 'receive',
										id: order.id,
										expectedReceived: order.received,
										receiptId,
										quantity: Number(f.quantity),
										invoice: f.invoice,
										batch: f.batch,
										expiry: f.expiry,
										attested: f.attested === 'on',
									});
							}}
						>
							{form === 'supplier' ? (
								<>
									{(['name', 'email', 'phone', 'address'] as const).map((k) => (
										<label key={k}>
											{k}
											<input
												name={k}
												defaultValue={supplier[k] || ''}
												required={k === 'name'}
												type={k === 'email' ? 'email' : 'text'}
											/>
										</label>
									))}
								</>
							) : form === 'order' ? (
								<>
									<label>
										Supplier
										<select name="supplierId" required>
											<option value="">Select supplier</option>
											{data.suppliers.map((s) => (
												<option key={s.id} value={s.id}>
													{s.name}
												</option>
											))}
										</select>
									</label>
									<button type="button" onClick={() => L(true)}>
										{medicine ? medicine.english : 'Select medicine'}
									</button>
									<label>
										Quantity
										<input name="quantity" type="number" min="1" max="1000000" required />
									</label>
								</>
							) : (
								<>
									<p>
										{order?.medication} · Outstanding:{' '}
										{(order?.quantity || 0) - (order?.received || 0)}
									</p>
									<label>
										Quantity received
										<input
											name="quantity"
											type="number"
											min="1"
											max={(order?.quantity || 0) - (order?.received || 0)}
											required
										/>
									</label>
									<label>
										Supplier invoice / delivery reference
										<input name="invoice" required />
									</label>
									<label>
										Batch
										<input name="batch" required />
									</label>
									<label>
										Expiry
										<input name="expiry" type="date" required />
									</label>
									<label>
										<input name="attested" type="checkbox" required /> I confirm physical receipt of
										this stock.
									</label>
								</>
							)}
							<button disabled={busy || (form === 'order' && !medicine)}>
								{form === 'receipt' ? 'Confirm receipt' : 'Save'}
							</button>
							{busy && <Loading label="Saving changes…" />}
						</form>
					</section>
				</div>
			)}
			{lookup && (
				<MedicineLookup
					close={() => L(false)}
					pick={(m) => {
						M(m);
						L(false);
					}}
				/>
			)}
		</section>
	);
}
