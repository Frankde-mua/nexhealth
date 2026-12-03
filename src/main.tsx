import { PharmacyReports } from './pharmacy-reports';
import { PharmacyAgent } from './pharmacy-agent';
import { PharmacySales } from './pharmacy-sales';
import { Suppliers } from './suppliers';
import { PharmacyNotifications } from './pharmacy-notifications';
import { Loading } from './loading';
import { NavIcon } from './nav-icon';
import { MedicinePicker } from './medicines';
import { MedicationAgent, ShortagePopup, type AgentData, type AgentBatch } from './medication-agent';
import { Maintenance } from './maintenance';
import { Regional } from './regional';
import { Operations } from './operations';
import { VideoRoom, guestInvite } from './video';
import { Catalogue } from './catalogue';
import { Clinical, type Consultation } from './clinical';
import { Patients } from './patients';
import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';
type Offer = {
	stockBatchId?: string;
	receivedQuantity?: number;
	unitPriceCents?: number;
	id: string;
	provider: string;
	qty: number;
	batch: string;
	expiry: string;
	status: string;
	stage: number;
};
type Req = {
	linkedPrescription?: string;
	replenishment?: boolean;
	agentManaged?: boolean;
	kind: string;
	id: string;
	owner: string;
	name: string;
	strength: string;
	location: string;
	required: number;
	allocated: number;
	dispensed: number;
	urgency: string;
	offers: Offer[];
};
type User = { id: string; name: string; role: string; verified: boolean };
type State = {
	agent: AgentData;
	inventory: AgentBatch[];
	consultations: Consultation[];
	patients: import('./patients').Patient[];
	user: User;
	requests: Req[];
	providers: User[];
	events: { time: string; message: string }[];
	alerts: { requestId: string; message: string }[];
};
const stages = ['Accepted', 'Preparing', 'Ready for collection', 'In transit', 'Received', 'Verified', 'Dispensed'];
async function api(path: string, body?: object) {
	const r = await fetch(
		'/api/' + path,
		body
			? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
			: undefined
	);
	const raw = await r.text();
	let j;
	try {
		j = JSON.parse(raw);
	} catch {
		throw Error(`API ${r.status}: invalid or empty response. Check backend and proxy.`);
	}
	if (!r.ok) throw Error(j.error || `API ${r.status}`);
	return j;
}
function App() {
	const [s, setS] = useState<State | null>(null),
		[error, setError] = useState(''),
		[register, setRegister] = useState(false),
		[page, setPage] = useState('Dashboard'),
		[ai, setAi] = useState(''),
		[busy, setBusy] = useState(false);
	const [initial, setInitial] = useState(true),
		[authLabel, setAuthLabel] = useState('');
	const [maintenanceOpen, setMaintenanceOpen] = useState(false),
		[tariffOpen, setTariffOpen] = useState(false),
		[icdOpen, setIcdOpen] = useState(false);
	const refresh = async () => setS(await api('state'));
	useEffect(() => {
		refresh()
			.catch(() => {})
			.finally(() => setInitial(false));
		const t = setInterval(() => refresh().catch(() => {}), 30000);
		return () => clearInterval(t);
	}, []);
	const run = async (fn: () => Promise<void>) => {
		setBusy(true);
		setError('');
		try {
			await fn();
		} catch (e) {
			setError(String(e));
		} finally {
			setBusy(false);
		}
	};
	const act = (a: object) =>
		run(async () => {
			await api('action', a);
			await refresh();
		});
	const fields = (e: React.FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		return Object.fromEntries(new FormData(e.currentTarget));
	};
	const u = s?.user;
	if (initial || authLabel) return <Loading full label={authLabel || 'Loading NexHealth…'} />;
	if (!s || !u)
		return (
			<main>
				<div className="login-brand">
					<img src="/nexhealth-icon.png" alt="" />
					<div>
						<h1>NexHealth</h1>
						<small>care without boundries</small>
					</div>
				</div>
				<section className="panel">
					<h2>{register ? 'Register provider' : 'Provider login'}</h2>
					<form
						className="form"
						onSubmit={(e) => {
							const f = fields(e);
							setAuthLabel(register ? 'Registering…' : 'Signing in…');
							void run(async () => {
								await api(register ? 'register' : 'login', f);
								if (register) setRegister(false);
								else {
									await refresh();
									setPage('Dashboard');
								}
							}).finally(() => setAuthLabel(''));
						}}
					>
						{register && (
							<>
								<label>
									Organisation
									<input name="name" required />
								</label>
								<label>
									Role
									<select name="role">
										<option value="practice">Practice</option>
										<option value="pharmacy">Pharmacy</option>
									</select>
								</label>
							</>
						)}
						<label>
							Email
							<input name="email" type="email" required />
						</label>
						<label>
							Password
							<input name="password" type="password" minLength={12} required />
						</label>
						<button disabled={busy}>{register ? 'Register' : 'Sign in'}</button>
					</form>
					<button className="outline" onClick={() => setRegister(!register)}>
						{register ? 'Back to login' : 'Register a provider'}
					</button>
					{error && <p role="alert">{error}</p>}
				</section>
			</main>
		);
	return (
		<div className="shell">
			<aside>
				<div className="brand">
					<span className="brand-line">
						<img src="/nexhealth-icon.png" alt="" />
						NexHealth
					</span>
					<small>care without boundries</small>
				</div>
				{(u.role === 'pharmacy'
					? [
							'Inventory',
							'Suppliers',
							'Supplier orders',
							'Sales & Billing',
							'Reports',
							'Stocktaking',
							'Donation feed',
							'Purchase feed',
							'My fulfilment',
							'AI Medication Manager',
							'Regional settings',
						]
					: u.role === 'admin'
						? ['Dashboard', 'Administration', 'ICD-10 Catalogue', 'AI Medication Manager']
						: [
								'Dashboard',
								'Patients & guardians',
								'Consultations',
								'Prescriptions',
								'Billing',
								'Inventory',
								'Maintenance',
								'Medication assistance',
								'Purchase orders',
								'AI Medication Manager',
							]
				).map((n) =>
					n === 'Maintenance' ? (
						<div key={n} className={'maintenance-nav ' + (maintenanceOpen ? 'expanded' : '')}>
							<button
								type="button"
								className="nav maintenance-toggle"
								aria-expanded={maintenanceOpen}
								onClick={() => setMaintenanceOpen((v) => !v)}
							>
								<span className="nh-nav-label">
									<NavIcon name="Maintenance" />
									Maintenance
								</span>
								<span aria-hidden="true">{maintenanceOpen ? '⌄' : '›'}</span>
							</button>
							{maintenanceOpen && (
								<div className="maintenance-children">
									{[
										{
											label: 'Tariff',
											open: tariffOpen,
											toggle: setTariffOpen,
											table: 'Tariff Table',
										},
										{ label: 'ICD-10', open: icdOpen, toggle: setIcdOpen, table: 'ICD-10 Table' },
									].map((item) => (
										<div key={item.label}>
											<button
												type="button"
												className="nav maintenance-toggle"
												aria-expanded={item.open}
												onClick={() => item.toggle((v) => !v)}
											>
												<span className="nh-nav-label">
													<NavIcon name={item.label} />
													{item.label}
												</span>
												<span aria-hidden="true">{item.open ? '⌄' : '›'}</span>
											</button>
											{item.open && (
												<button
													type="button"
													className={
														'nav maintenance-leaf ' + (page === item.table ? 'active' : '')
													}
													aria-current={page === item.table ? 'page' : undefined}
													onClick={() => setPage(item.table)}
												>
													<NavIcon name={item.table} />
													{item.table}
												</button>
											)}
										</div>
									))}
									<button
										className={
											'nav maintenance-leaf ' + (page === 'Regional settings' ? 'active' : '')
										}
										onClick={() => setPage('Regional settings')}
									>
										<NavIcon name="Regional settings" />
										Regional settings
									</button>
								</div>
							)}
						</div>
					) : (
						<button key={n} className={'nav ' + (page === n ? 'active' : '')} onClick={() => setPage(n)}>
							<NavIcon name={n} />
							{n}
						</button>
					)
				)}
				<p>
					{u.name} · {u.role}
				</p>
				<button
					className="nh-signout"
					onClick={() => {
						setAuthLabel('Signing out…');
						void run(async () => {
							await api('logout', {});
							setS(null);
						}).finally(() => setAuthLabel(''));
					}}
				>
					<NavIcon name="Sign out" />
					Sign out
				</button>
			</aside>
			<main>
				<header>
					<h1>{u.role === 'pharmacy' && page === 'Dashboard' ? 'Donation feed' : page}</h1>
					{u.role === 'pharmacy' && u.verified && (
						<PharmacyNotifications
							key={u.id}
							api={api}
							navigate={(kind) => {
								setPage(kind === 'purchase' ? 'Purchase feed' : 'Donation feed');
								void refresh().catch(() => {});
							}}
						/>
					)}
					<span className="pill">{u.verified ? 'Approved account' : 'Pending review'}</span>
				</header>
				<div className="notice">
					Development only · Fictional data · Approval is not external licence verification
				</div>
				{busy && <Loading label="Processing request…" />}
				{error && <p role="alert">{error}</p>}
				{!u.verified ? (
					<section className="panel">Await administrator approval before participating.</section>
				) : (
					<>
						{u.role === 'practice' && <ShortagePopup data={s.agent} act={act} busy={busy} />}{' '}
						{page === 'AI Medication Manager' && u.role === 'pharmacy' && (
							<PharmacyAgent data={(s as any).pharmacyAgent} alerts={s.agent?.alerts || []} />
						)}{' '}
						{page === 'AI Medication Manager' && u.role === 'practice' && (
							<MedicationAgent data={s.agent} inventory={s.inventory || []} act={act} busy={busy} />
						)}{' '}
						{u.role === 'pharmacy' && ['Suppliers', 'Supplier orders'].includes(page) && (
							<Suppliers key={page} ordersPage={page === 'Supplier orders'} />
						)}{' '}
						{u.role === 'pharmacy' && ['Reports', 'Stocktaking'].includes(page) && (
							<PharmacyReports key={page} stocktaking={page === 'Stocktaking'} />
						)}{' '}
						{u.role === 'pharmacy' && page === 'Sales & Billing' && <PharmacySales />}
						{page === 'Regional settings' && <Regional />}
						{((u.role === 'practice' && ['Prescriptions', 'Billing', 'Inventory'].includes(page)) ||
							(u.role === 'pharmacy' && page === 'Inventory')) && (
							<Operations
								pharmacy={u.role === 'pharmacy'}
								key={page}
								page={page}
								patients={s.patients || []}
								consultations={s.consultations || []}
							/>
						)}
						{['Tariff Table', 'ICD-10 Table'].includes(page) && u.role === 'practice' && (
							<Maintenance key={page} initialKind={page === 'Tariff Table' ? 'tariff' : 'icd'} />
						)}
						{page === 'ICD-10 Catalogue' && u.role !== 'pharmacy' && (
							<Catalogue admin={u.role === 'admin'} />
						)}
						{u.role !== 'pharmacy' && page === 'Dashboard' && (
							<section className="metrics">
								{[
									['Requests', s.requests.length],
									['Allocated', s.requests.reduce((n, r) => n + r.allocated, 0)],
									['Completed', s.requests.filter((r) => r.dispensed === r.required).length],
								].map(([k, v]) => (
									<article key={k}>
										<small>{k}</small>
										<strong>{v}</strong>
									</article>
								))}
							</section>
						)}
						{page === 'Patients & guardians' && u.role === 'practice' && (
							<Patients patients={s.patients || []} act={act} busy={busy} />
						)}
						{page === 'Consultations' && u.role === 'practice' && (
							<Clinical
								patients={s.patients || []}
								consultations={s.consultations || []}
								act={act}
								busy={busy}
								refresh={() => {
									refresh().catch((e) => setError(String(e)));
								}}
							/>
						)}{' '}
						{page === 'Administration' && u.role === 'admin' && (
							<section className="panel">
								<h2>Provider review</h2>
								{s.providers.map((p) => (
									<article key={p.id} className="request">
										{p.name} · {p.role} · {p.verified ? 'Approved' : 'Pending'}{' '}
										{!p.verified && (
											<button
												disabled={busy}
												onClick={() => act({ type: 'verify', userId: p.id })}
											>
												Approve after external checks
											</button>
										)}
									</article>
								))}
							</section>
						)}
						{[
							'Dashboard',
							'Medication assistance',
							'Purchase orders',
							'Donation feed',
							'Purchase feed',
							'My fulfilment',
						].includes(page) && (
							<section className="panel">
								<h2>
									{page === 'Purchase orders'
										? 'Purchase orders'
										: page === 'Medication assistance'
											? 'Medication assistance'
											: 'Medication requests'}
								</h2>
								{u.role === 'practice' &&
									['Medication assistance', 'Purchase orders'].includes(page) && (
										<form
											className="form"
											onSubmit={(e) => {
												const f = fields(e);
												act({
													...f,
													type: 'create',
													replenishment: true,
													kind: page === 'Purchase orders' ? 'purchase' : 'donation',
													required: Number(f.required),
													authorized: f.authorized === 'on',
												});
											}}
										>
											<MedicinePicker />
											{['location', 'prescriptionRef'].map((k) => (
												<label key={k}>
													{k === 'location' ? 'Location' : 'Prescription Reference'}
													<input name={k} required />
												</label>
											))}
											<label>
												Quantity
												<input name="required" type="number" min="1" required />
											</label>
											<label>
												Urgency
												<select name="urgency">
													<option>Routine</option>
													<option>Urgent</option>
													<option>Critical</option>
												</select>
											</label>
											<label>
												<input name="authorized" type="checkbox" required /> Authorised
												prescription confirmed
											</label>
											<button disabled={busy}>Create request</button>
										</form>
									)}
								{s.requests
									.filter((r) =>
										page === 'My fulfilment'
											? r.offers.length > 0
											: page === 'Purchase feed' || page === 'Purchase orders'
												? r.kind === 'purchase'
												: page === 'Donation feed' ||
													  page === 'Medication assistance' ||
													  (u.role === 'pharmacy' && page === 'Dashboard')
													? r.kind === 'donation'
													: true
									)
									.map((r) => (
										<article className="request" key={r.id}>
											<h3>
												{r.kind === 'purchase' ? 'Purchase request' : 'Donation request'} ·{' '}
												{r.name} · {r.strength}
											</h3>
											<p>
												{r.location} · {r.urgency} ·{' '}
												{r.dispensed === r.required
													? 'Completed'
													: r.offers.some((o) => o.status === 'Accepted' && o.stage === 3)
														? 'In transit'
														: r.allocated
															? 'Allocated'
															: r.offers.some((o) => o.status === 'Pending')
																? 'Awaiting approval'
																: 'Open'}{' '}
												· {r.required - r.allocated} unallocated · {r.dispensed}{' '}
												{r.kind === 'purchase' ? 'completed' : 'dispensed'}
											</p>
											<progress max={r.required} value={r.dispensed} />
											{u.role === 'pharmacy' &&
												page !== 'My fulfilment' &&
												r.allocated < r.required && (
													<form
														className="form"
														onSubmit={(e) => {
															const f = fields(e);
															act({
																...f,
																type: 'offer',
																id: r.id,
																qty: Number(f.qty),
																unitPriceCents: Math.round(Number(f.price) * 100),
																eligible: f.eligible === 'on',
															});
														}}
													>
														<label>
															Quantity
															<input
																name="qty"
																type="number"
																min="1"
																max={r.required - r.allocated}
																required
															/>
														</label>
														{r.kind === 'purchase' && (
															<label>
																Unit price (ZAR)
																<input
																	name="price"
																	type="number"
																	min="0.01"
																	step="0.01"
																	required
																/>
															</label>
														)}
														<label>
															Batch
															<input name="batch" required />
														</label>
														<label>
															Expiry
															<input name="expiry" type="date" required />
														</label>
														<label>
															<input name="eligible" type="checkbox" required />{' '}
															Eligibility and exact medication match confirmed
														</label>
														<button disabled={busy}>
															{r.kind === 'purchase' ? 'Submit quote' : 'Submit donation'}
														</button>
													</form>
												)}
											{r.offers.map((o) => (
												<div className="event" key={o.id}>
													<strong>
														{o.qty} units · {o.status}{' '}
														{o.status === 'Accepted' &&
															(r.kind === 'purchase' && o.stage === 6
																? 'Order completed'
																: stages[o.stage])}
													</strong>
													{r.kind === 'purchase' && (
														<p>
															Quote total: R{' '}
															{(((o.unitPriceCents || 0) * o.qty) / 100).toFixed(2)}
														</p>
													)}
													<p>
														Batch {o.batch} · Expiry {o.expiry}
														{o.receivedQuantity !== undefined
															? ` · Received ${o.receivedQuantity}/${o.qty}`
															: ''}
													</p>
													{(o.status === 'Pending' ||
														(o.status === 'Accepted' && o.stage < 3)) &&
														(r.owner === u.id || o.provider === u.id) && (
															<button
																disabled={busy}
																onClick={() => {
																	const reason = window.prompt('Cancellation reason');
																	if (reason?.trim())
																		act({
																			type: 'cancelOffer',
																			id: r.id,
																			offerId: o.id,
																			reason,
																		});
																}}
															>
																Cancel offer
															</button>
														)}
													{r.owner === u.id && o.status === 'Pending' && (
														<>
															<button
																disabled={busy}
																onClick={() =>
																	act({ type: 'approve', id: r.id, offerId: o.id })
																}
															>
																Accept
															</button>{' '}
															<button
																disabled={busy}
																onClick={() =>
																	act({ type: 'reject', id: r.id, offerId: o.id })
																}
															>
																Reject
															</button>
														</>
													)}
													{o.status === 'Accepted' &&
														o.stage < 6 &&
														((o.stage < 3 && o.provider === u.id) ||
															(o.stage >= 3 && r.owner === u.id)) && (
															<button
																disabled={busy}
																onClick={() => {
																	if (
																		(r.replenishment ||
																			(!r.linkedPrescription &&
																				o.stockBatchId)) &&
																		o.stage === 3
																	) {
																		const remaining =
																			o.qty - (o.receivedQuantity || 0);
																		const raw = window.prompt(
																			`Quantity physically received (remaining ${remaining}); verify batch ${o.batch}, expiry ${o.expiry} and condition`,
																			String(remaining)
																		);
																		if (
																			raw !== null &&
																			Number.isSafeInteger(Number(raw)) &&
																			Number(raw) > 0 &&
																			Number(raw) <= remaining &&
																			window.confirm(
																				'Confirm verified physical receipt?'
																			)
																		)
																			act({
																				type: 'agent.receive',
																				id: r.id,
																				offerId: o.id,
																				quantity: Number(raw),
																				expectedReceived:
																					o.receivedQuantity || 0,
																				attested: true,
																			});
																	} else if (
																		o.stage !== 2 ||
																		window.confirm(
																			'Confirm physical dispatch and deduct reserved stock?'
																		)
																	)
																		act({
																			type: 'advance',
																			id: r.id,
																			offerId: o.id,
																			expectedStage: o.stage,
																			attested: true,
																		});
																}}
															>
																Confirm{' '}
																{(r.replenishment ||
																	(!r.linkedPrescription && o.stockBatchId)) &&
																o.stage === 3
																	? 'stock receipt'
																	: r.kind === 'purchase' && o.stage === 5
																		? 'order completion'
																		: stages[o.stage + 1]}
															</button>
														)}
												</div>
											))}
										</article>
									))}
							</section>
						)}
						{u.role !== 'pharmacy' && ['Dashboard', 'AI Medication Manager'].includes(page) && (
							<section className="panel">
								<h2>Monitoring & AI</h2>
								{s.alerts.map((a, i) => (
									<p key={i} className="insight">
										{a.message} · {a.requestId.slice(0, 8)}
									</p>
								))}
								{u.role !== 'pharmacy' && (
									<button
										disabled={busy}
										onClick={() => run(async () => setAi((await api('ai', {})).text))}
									>
										Generate AI summary
									</button>
								)}
								{ai && <p>{ai}</p>}
								<h3>Activity</h3>
								{s.events
									.slice()
									.reverse()
									.map((e, i) => (
										<p key={i}>
											{e.time} · {e.message}
										</p>
									))}
							</section>
						)}
					</>
				)}
			</main>
		</div>
	);
}
createRoot(document.getElementById('root')!).render(guestInvite ? <VideoRoom guest={guestInvite} /> : <App />);
