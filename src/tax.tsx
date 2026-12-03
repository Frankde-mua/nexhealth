import { Loading } from './loading';
import React, { useEffect, useState } from 'react';
type Settings = { registered: boolean; vatNumber: string; vatBps: number; method: 'inclusive' | 'exclusive' };
type Audit = { id: string; time: string; actorName: string; changes: string[]; before: Settings; after: Settings };
type Data = { currency: string; settings: Settings; audit: Audit[] };
export async function taxCall(a?: object): Promise<Data> {
	const r = await fetch(
		'/api/tax',
		a ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(a) } : undefined
	);
	const j = await r.json();
	if (!r.ok) throw Error(j.error);
	return j;
}
// Mirrors server/tax.mjs computeTax so the preview matches what invoices will actually record.
export function split(base: number, bps: number, method: string) {
	const vat = method === 'inclusive' ? Math.round((base * bps) / (10000 + bps)) : Math.round((base * bps) / 10000);
	const net = method === 'inclusive' ? base - vat : base;
	return { net, vat, gross: net + vat };
}
const labels: Record<string, string> = {
	registered: 'VAT registered',
	vatNumber: 'VAT number',
	vatBps: 'VAT rate',
	method: 'Pricing method',
};
const show = (k: string, v: Settings) =>
	k === 'vatBps'
		? `${v.vatBps / 100}%`
		: k === 'registered'
			? v.registered
				? 'Yes'
				: 'No'
			: String(v[k as keyof Settings] || '—');
export function TaxSettings() {
	const [d, setD] = useState<Data>(),
		[registered, setRegistered] = useState(false),
		[number, setNumber] = useState(''),
		[percent, setPercent] = useState('15'),
		[method, setMethod] = useState<'inclusive' | 'exclusive'>('inclusive'),
		[example, setExample] = useState('350'),
		[error, setError] = useState(''),
		[message, setMessage] = useState(''),
		[busy, B] = useState(true);
	const load = (x: Data) => {
		setD(x);
		setRegistered(x.settings.registered);
		setNumber(x.settings.vatNumber);
		setPercent(String(x.settings.vatBps / 100));
		setMethod(x.settings.method);
	};
	useEffect(() => {
		taxCall()
			.then(load)
			.catch((e) => setError(String(e)))
			.finally(() => B(false));
	}, []);
	const rate = Number(percent),
		valid =
			percent.trim() !== '' &&
			Number.isFinite(rate) &&
			rate >= 0 &&
			rate <= 100 &&
			Math.abs(rate * 100 - Math.round(rate * 100)) < 1e-6;
	const bps = valid ? Math.round(rate * 100) : 0,
		base = Math.round(Number(example || 0) * 100),
		p = split(Number.isFinite(base) && base >= 0 ? base : 0, bps, method),
		cur = d?.currency || 'ZAR',
		money = (n: number) => `${cur} ${(n / 100).toFixed(2)}`;
	const dirty =
		!!d &&
		(registered !== d.settings.registered ||
			number.trim() !== d.settings.vatNumber ||
			(valid && bps !== d.settings.vatBps) ||
			method !== d.settings.method);
	return (
		<section className="panel">
			<h2>Tax Settings</h2>
			<p>Maintenance → Regional Settings → Tax Settings</p>
			{busy && <Loading label="Loading tax settings…" />}
			{error && <p role="alert">{error}</p>}
			{message && <p aria-live="polite">{message}</p>}
			{d && (
				<>
					<form
						className="form"
						onSubmit={async (e) => {
							e.preventDefault();
							B(true);
							setError('');
							setMessage('');
							try {
								load(
									await taxCall({
										type: 'settings',
										registered,
										vatNumber: number,
										vatPercent: rate,
										method,
									})
								);
								setMessage('Tax settings saved. Changes apply to new invoices only.');
							} catch (x) {
								setError(String(x));
							} finally {
								B(false);
							}
						}}
					>
						<label>
							<input
								type="checkbox"
								checked={registered}
								onChange={(e) => setRegistered(e.target.checked)}
							/>{' '}
							VAT registered
						</label>
						<label>
							VAT registration number
							<input
								value={number}
								maxLength={30}
								required={registered}
								onChange={(e) => setNumber(e.target.value)}
							/>
						</label>
						<label>
							VAT percentage (%)
							<input
								type="number"
								min="0"
								max="100"
								step="0.01"
								required
								value={percent}
								onChange={(e) => setPercent(e.target.value)}
								aria-invalid={!valid}
							/>
						</label>
						<fieldset>
							<legend>Default pricing method</legend>
							<label>
								<input
									type="radio"
									name="method"
									checked={method === 'inclusive'}
									onChange={() => setMethod('inclusive')}
								/>{' '}
								VAT inclusive
							</label>
							<label>
								<input
									type="radio"
									name="method"
									checked={method === 'exclusive'}
									onChange={() => setMethod('exclusive')}
								/>{' '}
								VAT exclusive
							</label>
						</fieldset>
						<button disabled={busy || !valid || !dirty}>Save tax settings</button>
					</form>
					<h3>Live calculation preview</h3>
					<label>
						Example {method === 'inclusive' ? 'selling price (incl. VAT)' : 'price (excl. VAT)'}
						<input
							type="number"
							min="0"
							step="0.01"
							value={example}
							onChange={(e) => setExample(e.target.value)}
						/>
					</label>
					<p>
						Amount excluding VAT: <strong>{money(p.net)}</strong>
					</p>
					<p>
						VAT ({valid ? rate : '—'}%): <strong>{money(p.vat)}</strong>
					</p>
					<p>
						Total including VAT: <strong>{money(p.gross)}</strong>
					</p>
					<p>
						<small>
							Interactive preview only — does not modify your database.
							{!registered && ' Invoices will not show VAT until VAT registered is switched on.'}
						</small>
					</p>
					<h3>Change history</h3>
					{d.audit.length === 0 && <p>No changes recorded.</p>}
					{d.audit.map((a) => (
						<p key={a.id}>
							{a.time.slice(0, 16).replace('T', ' ')} · {a.actorName || 'Administrator'} ·{' '}
							{a.changes
								.map((k) => `${labels[k] || k}: ${show(k, a.before)} → ${show(k, a.after)}`)
								.join('; ')}
						</p>
					))}
				</>
			)}
		</section>
	);
}
