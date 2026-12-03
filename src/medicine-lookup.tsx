import React, { useState } from 'react';
import { useMedicines, Medicine } from './medicines';
import { Loading } from './loading';
export function MedicineLookup({ close, pick }: { close: () => void; pick: (m: Medicine) => void }) {
	const [q, Q] = useState(''),
		[offset, O] = useState(0),
		[selected, S] = useState<Medicine | null>(null);
	const { data, error, loading } = useMedicines(q, offset);
	return (
		<div
			className="invoice-overlay"
			onKeyDown={(e) => {
				if (e.key === 'Escape') close();
			}}
		>
			<section
				role="dialog"
				aria-modal="true"
				aria-label="Medicine Lookup"
				className="invoice-dialog medicine-lookup-dialog"
			>
				<header>
					<h2>Medicine Lookup</h2>
					<button type="button" onClick={close}>
						Close
					</button>
				</header>
				<input
					autoFocus
					placeholder="Search Code, English or NAPPI Code"
					value={q}
					onChange={(e) => {
						Q(e.target.value);
						O(0);
						S(null);
					}}
					onKeyDown={(e) => {
						if (e.key === 'Enter') e.preventDefault();
					}}
				/>
				{loading && <Loading label="Loading medicines…" />}
				{error && <p role="alert">{error}</p>}
				<div className="medicine-scroll" aria-busy={loading}>
					<table className="medicine-table">
						<thead>
							<tr>
								{['Code', 'English', 'NAPPI Code', 'Strength', 'Packsize', 'Source fee', 'On hand'].map(
									(h) => (
										<th key={h}>{h}</th>
									)
								)}
							</tr>
						</thead>
						<tbody>
							{!loading &&
								!error &&
								data.rows.map((m) => (
									<tr
										key={m.code}
										className={selected?.code === m.code ? 'selected' : ''}
										onDoubleClick={() => pick(m)}
									>
										<td>
											<button type="button" onClick={() => S(m)}>
												{m.code}
											</button>
										</td>
										<td>{m.english}</td>
										<td>{m.nappi || '—'}</td>
										<td>{m.strength || '—'}</td>
										<td>{m.packsize || '—'}</td>
										<td>{m.fee || '—'}</td>
										<td>{m.on_hand}</td>
									</tr>
								))}
						</tbody>
					</table>
				</div>
				{!loading && !error && !data.rows.length && <p>No medicines found.</p>}
				<p>
					Showing {data.total ? offset + 1 : 0}–{Math.min(offset + 10, data.total)} of {data.total} results
				</p>
				<button
					type="button"
					disabled={loading || !offset}
					onClick={() => {
						O(offset - 10);
						S(null);
					}}
				>
					Previous
				</button>{' '}
				<button
					type="button"
					disabled={loading || offset + 10 >= data.total}
					onClick={() => {
						O(offset + 10);
						S(null);
					}}
				>
					Next
				</button>
				<p>Source fees are reference values only. Confirm the billing fee separately.</p>
				<button
					type="button"
					disabled={!selected || loading || !!error}
					onClick={() => {
						if (selected) pick(selected);
					}}
				>
					Select medicine
				</button>
			</section>
		</div>
	);
}
