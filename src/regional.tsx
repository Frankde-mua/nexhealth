import { Loading } from './loading';
import React, { useEffect, useState } from 'react';
type Data = {
	countries: Record<string, string>;
	currencies: string[];
	settings: { country: string; currency: string; vatRate?: number; vatMode?: string; vatNumber?: string };
	payments: { id: string; invoiceId: string; currency: string; amountCents: number; status: string }[];
	runs: { id: string; time: string; count: number }[];
	notifications: { id: string; time: string; message: string }[];
};
export async function regional(a?: object): Promise<Data> {
	const r = await fetch(
		'/api/regional',
		a ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(a) } : undefined
	);
	const j = await r.json();
	if (!r.ok) throw Error(j.error);
	return j;
}
export function Regional() {
	const [d, setD] = useState<Data>(),
		[country, setCountry] = useState('ZA'),
		[currency, setCurrency] = useState('ZAR'),
		[vatRate, V] = useState(15),
		[vatMode, M] = useState('inclusive'),
		[vatNumber, N] = useState(''),
		[error, setError] = useState(''),
		[busy, B] = useState(true);
	useEffect(() => {
		regional()
			.then((x) => {
				setD(x);
				setCountry(x.settings.country);
				setCurrency(x.settings.currency);
				V(x.settings.vatRate ?? 15);
				M(x.settings.vatMode ?? 'inclusive');
				N(x.settings.vatNumber ?? '');
			})
			.catch((e) => setError(String(e)))
			.finally(() => B(false));
	}, []);
	return (
		<section className="panel">
			<h2>Regional settings</h2>
			{busy && <Loading label="Loading regional settings…" />}
			{error && <p role="alert">{error}</p>}
			{d && (
				<>
					<form
						className="form"
						onSubmit={(e) => {
							e.preventDefault();
							B(true);
							setError('');
							regional({ type: 'settings', country, currency, vatRate, vatMode, vatNumber })
								.then(setD)
								.catch((e) => setError(String(e)))
								.finally(() => B(false));
						}}
					>
						<label>
							Country
							<select
								value={country}
								onChange={(e) => {
									setCountry(e.target.value);
									setCurrency(d.countries[e.target.value]);
								}}
							>
								{Object.keys(d.countries)
									.sort()
									.map((c) => (
										<option key={c}>{c}</option>
									))}
							</select>
						</label>
						<label>
							Currency
							<select value={currency} onChange={(e) => setCurrency(e.target.value)}>
								{d.currencies.map((c) => (
									<option key={c}>{c}</option>
								))}
							</select>
						</label>
						<label>
							VAT percentage
							<input
								type="number"
								min="0"
								max="100"
								step="0.01"
								value={vatRate}
								onChange={(e) => V(Number(e.target.value))}
							/>
						</label>
						<label>
							Price basis
							<select value={vatMode} onChange={(e) => M(e.target.value)}>
								<option value="inclusive">VAT inclusive</option>
								<option value="exclusive">VAT exclusive</option>
							</select>
						</label>
						<label>
							VAT registration number
							<input value={vatNumber} onChange={(e) => N(e.target.value)} />
						</label>
						<small>
							VAT is applied only when a registration number is entered. Verify registration and
							applicable tax treatment.
						</small>
						<button disabled={busy}>Save settings</button>
					</form>
					<p>
						Saved: {d.settings.country} / {d.settings.currency}. Existing invoices retain their currency.
						Purchase quotations remain ZAR.
					</p>
					<h3>Demo payment history</h3>
					{d.payments.map((p) => (
						<p key={p.id}>
							{p.currency} {(p.amountCents / 100).toFixed(2)} · {p.status}
						</p>
					))}
					<h3>Automation history</h3>
					{d.runs.map((r) => (
						<p key={r.id}>
							{r.time} · {r.count} alerts
						</p>
					))}
					<h3>Notifications</h3>
					{d.notifications
						.slice(-30)
						.reverse()
						.map((n) => (
							<p key={n.id}>
								{n.time} · {n.message}
							</p>
						))}
				</>
			)}
		</section>
	);
}
export function DemoPayment({
	invoiceId,
	balance,
	currency,
}: {
	invoiceId: string;
	balance: number;
	currency: string;
}) {
	const [id, setId] = useState(''),
		[message, setMessage] = useState(''),
		[busy, setBusy] = useState(false);
	const run = async (type: string) => {
		setBusy(true);
		try {
			const d = await regional({ type, invoiceId, id, amountCents: balance });
			const p =
				type === 'demo.start'
					? d.payments.filter((p) => p.invoiceId === invoiceId && p.status === 'pending').at(-1)
					: d.payments.find((p) => p.id === id);
			setId(p?.status === 'pending' ? p.id : '');
			setMessage(p?.status || 'No transaction');
		} catch (e) {
			setMessage(String(e));
		} finally {
			setBusy(false);
		}
	};
	return (
		<div>
			{busy && <Loading label="Processing demo payment…" />}
			<p>
				Demo only: {currency} {(balance / 100).toFixed(2)}. No real balance changes.
			</p>
			{id ? (
				<>
					<button disabled={busy} onClick={() => run('demo.success')}>
						Simulate success
					</button>
					<button disabled={busy} onClick={() => run('demo.fail')}>
						Simulate failure
					</button>
				</>
			) : (
				<button disabled={busy || balance <= 0} onClick={() => run('demo.start')}>
					Start demo payment
				</button>
			)}
			<p>{message}</p>
		</div>
	);
}
