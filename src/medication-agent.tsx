import React, { useState } from 'react';
export type AgentBatch = { id: string; medication: string; strength: string; quantity: number };
type Alert = {
	id: string;
	medication: string;
	strength: string;
	available: number;
	minimum: number;
	quantity: number;
	status: string;
	importance?: string;
	critical: boolean;
	paediatric: boolean;
};
export type AgentData = {
	policies: {
		id: string;
		medication: string;
		strength: string;
		minimum: number;
		quantity: number;
		enabled: boolean;
	}[];
	alerts: Alert[];
};
type Props = { data: AgentData; act: (a: object) => void; busy: boolean };
export function ShortagePopup({ data, act, busy }: Props) {
	const [dismissed, setDismissed] = useState<string[]>([]);
	const a = data?.alerts.find(
		(a) => a.status === 'pending' && (a.critical || a.importance === 'High') && !dismissed.includes(a.id)
	);
	if (!a) return null;
	return (
		<div className="agent-overlay">
			<section className="panel agent-dialog" role="dialog" aria-label="Medication shortage">
				<h2>{a.critical ? 'Critical medication shortage' : 'Low medication stock'}</h2>
				<p>
					{a.medication} {a.strength} · {a.available} available · minimum {a.minimum}
				</p>
				<form
					className="agent-form"
					onSubmit={(e) => {
						e.preventDefault();
						const f = new FormData(e.currentTarget);
						act({
							type: 'agent.approve',
							id: a.id,
							kind: f.get('kind'),
							quantity: Number(f.get('quantity')),
							location: f.get('location'),
							prescriptionRef: f.get('reference'),
							authorized: f.get('authorized') === 'on',
						});
					}}
				>
					<label>
						Action
						<select name="kind">
							<option value="donation">Medication assistance</option>
							<option value="purchase">Purchase request</option>
						</select>
					</label>
					<label>
						Quantity
						<input name="quantity" type="number" min="1" defaultValue={a.quantity} required />
					</label>
					<label>
						Location
						<input name="location" required />
					</label>
					<label>
						Authorised prescription reference
						<input name="reference" required />
					</label>
					<label>
						<input type="checkbox" name="authorized" required /> Authorised prescription confirmed
					</label>
					<button disabled={busy}>Approve request</button>
					<button type="button" className="outline" onClick={() => setDismissed((v) => [...v, a.id])}>
						Dismiss for this session
					</button>
				</form>
			</section>
		</div>
	);
}
export function MedicationAgent({ data, inventory, act, busy }: Props & { inventory: AgentBatch[] }) {
	return (
		<section className="panel">
			<h2>Medication monitoring settings</h2>
			<form
				className="agent-form"
				onSubmit={(e) => {
					e.preventDefault();
					const f = new FormData(e.currentTarget);
					act({
						type: 'agent.policy',
						batchId: f.get('batch'),
						minimum: Number(f.get('minimum')),
						quantity: Number(f.get('quantity')),
						critical: f.get('critical') === 'on',
						paediatric: f.get('paediatric') === 'on',
						enabled: f.get('enabled') === 'on',
					});
				}}
			>
				<label>
					Medication
					<select name="batch" required>
						<option value="">Select inventory medication</option>
						{inventory.map((b) => (
							<option key={b.id} value={b.id}>
								{b.medication} {b.strength}
							</option>
						))}
					</select>
				</label>
				<label>
					Minimum stock
					<input name="minimum" type="number" min="0" defaultValue="10" required />
				</label>
				<label>
					Reorder quantity
					<input name="quantity" type="number" min="1" defaultValue="50" required />
				</label>
				<label>
					<input name="critical" type="checkbox" /> Critical medication
				</label>
				<label>
					<input name="paediatric" type="checkbox" /> Paediatric medication
				</label>
				<label>
					<input name="enabled" type="checkbox" defaultChecked /> Enable monitoring
				</label>
				<button disabled={busy}>Save monitoring policy</button>
			</form>
			<h3>Monitored medications</h3>
			{data?.policies.map((p) => (
				<p key={p.id}>
					{p.medication} {p.strength} · minimum {p.minimum} · {p.enabled ? 'Enabled' : 'Disabled'}
				</p>
			))}
			<h3>Shortage activity</h3>
			{data?.alerts.map((a) => (
				<p key={a.id}>
					{a.medication} · {a.status}
				</p>
			))}
		</section>
	);
}
