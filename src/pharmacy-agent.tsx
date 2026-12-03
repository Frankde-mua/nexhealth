import React from 'react';
type Data = {
	checkedAt: string;
	expiry: { id: string; medication: string; batch: string; expiry: string; quantity: number; expired: boolean }[];
	matches: {
		id: string;
		kind: string;
		medication: string;
		strength: string;
		urgency: string;
		outstanding: number;
		available: number;
	}[];
};
export function PharmacyAgent({
	data,
	alerts,
}: {
	data?: Data;
	alerts: {
		id: string;
		medication: string;
		available: number;
		minimum: number;
		quantity: number;
		status: string;
		critical?: boolean;
	}[];
}) {
	return (
		<section className="panel">
			<h2>AI Medication Manager</h2>
			<p>
				Stock-based recommendations only. Configure monitoring thresholds in Inventory. Review supplier orders
				and network requests before authorising any transaction.
			</p>
			<h3>Replenishment recommendations</h3>
			{alerts
				.filter((a) => a.status === 'pending')
				.map((a) => (
					<p key={a.id}>
						{a.critical ? 'Critical shortage — ' : ''}
						{a.medication}: {a.available} available, minimum {a.minimum}. Suggested reorder: {a.quantity}{' '}
						units.
					</p>
				))}
			{!alerts.some((a) => a.status === 'pending') && <p>No pending shortages.</p>}
			<h3>Expiry monitoring — next 30 days</h3>
			{data?.expiry.map((b) => (
				<p key={b.id}>
					{b.medication} · batch {b.batch} · {b.quantity} units · {b.expiry} ·{' '}
					{b.expired ? 'Expired — do not supply' : 'Expiring soon'}
				</p>
			))}
			{!data?.expiry.length && <p>No expiry alerts.</p>}
			<h3>Matching incoming requests</h3>
			{data?.matches.map((r) => (
				<p key={r.id}>
					{r.kind === 'purchase' ? 'Purchase' : 'Donation'} · {r.medication} {r.strength} · {r.urgency} ·{' '}
					{r.outstanding} requested · {r.available} available. Review in the relevant request feed.
				</p>
			))}
			{!data?.matches.length && <p>No matching open requests.</p>}
			<small>Last checked: {data?.checkedAt || 'Awaiting refresh'}</small>
		</section>
	);
}
