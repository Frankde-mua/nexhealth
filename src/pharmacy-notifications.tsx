import React, { useEffect, useRef, useState } from 'react';
import { Loading } from './loading';
type Notice = {
	id: string;
	kind: 'purchase' | 'donation';
	name: string;
	quantity: number;
	urgency: string;
	time: string;
	read: boolean;
	available: boolean;
};
export function PharmacyNotifications({
	api,
	navigate,
}: {
	api: (path: string, body?: object) => Promise<any>;
	navigate: (kind: Notice['kind']) => void;
}) {
	const [rows, setRows] = useState<Notice[]>([]),
		[open, setOpen] = useState(false),
		[filter, setFilter] = useState('all'),
		[unreadOnly, setUnreadOnly] = useState(false),
		[popup, setPopup] = useState<Notice[]>([]),
		[error, setError] = useState(''),
		[busy, setBusy] = useState(false),
		[sound, setSound] = useState(false),
		[popups, setPopups] = useState(true);
	const seen = useRef(new Set<string>()),
		ready = useRef(false),
		pending = useRef(false),
		prefs = useRef({ sound, popups });
	prefs.current = { sound, popups };
	useEffect(() => {
		let active = true;
		async function poll() {
			if (pending.current) return;
			pending.current = true;
			try {
				const next: Notice[] = await api('pharmacy-notifications');
				if (!active) return;
				const fresh = next.filter((n) => !n.read && n.available && !seen.current.has(n.id));
				if (ready.current && fresh.length) {
					if (prefs.current.popups) setPopup((p) => [...p, ...fresh]);
					if (prefs.current.sound) {
						try {
							const ctx = new AudioContext(),
								o = ctx.createOscillator(),
								g = ctx.createGain();
							o.connect(g);
							g.connect(ctx.destination);
							g.gain.value = 0.08;
							o.frequency.value = 660;
							o.start();
							o.stop(ctx.currentTime + 0.18);
							o.onended = () => {
								void ctx.close();
							};
						} catch {}
					}
				}
				next.forEach((n) => seen.current.add(n.id));
				ready.current = true;
				setRows(next);
				setError('');
			} catch {
				if (active) setError('Notification connection interrupted; retrying.');
			} finally {
				pending.current = false;
			}
		}
		void poll();
		const t = setInterval(poll, 5000);
		return () => {
			active = false;
			clearInterval(t);
		};
	}, [api]);
	async function mark(body: object) {
		setBusy(true);
		try {
			setRows(await api('pharmacy-notifications', body));
			setError('');
		} catch (e) {
			setError(String(e));
		} finally {
			setBusy(false);
		}
	}
	const count = rows.filter((n) => !n.read).length,
		visible = rows.filter((n) => (filter === 'all' || n.kind === filter) && (!unreadOnly || !n.read));
	const current = popup[0];
	return (
		<div className="nh-notifications">
			<button
				className="outline"
				aria-label={`Notifications, ${count} unread`}
				aria-expanded={open}
				onClick={() => setOpen(!open)}
			>
				<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
					<path d="M18 8a6 6 0 0 0-12 0c0 8-3 8-3 10h18c0-2-3-2-3-10M10 21h4" />
				</svg>{' '}
				{count}
			</button>
			{error && <small role="status">{error}</small>}
			{open && (
				<section className="nh-notification-panel panel">
					<h2>Notifications</h2>
					<div className="nh-notification-filters">
						{['all', 'purchase', 'donation'].map((k) => (
							<button key={k} className={filter === k ? '' : 'outline'} onClick={() => setFilter(k)}>
								{k === 'all' ? 'All' : k === 'purchase' ? 'Purchases' : 'Donations'} (
								{rows.filter((n) => !n.read && (k === 'all' || n.kind === k)).length})
							</button>
						))}
					</div>
					<label>
						<input type="checkbox" checked={unreadOnly} onChange={(e) => setUnreadOnly(e.target.checked)} />{' '}
						Unread only
					</label>
					<label>
						<input type="checkbox" checked={popups} onChange={(e) => setPopups(e.target.checked)} /> Pop-up
						alerts
					</label>
					<label>
						<input type="checkbox" checked={sound} onChange={(e) => setSound(e.target.checked)} /> Sound
						(browser permitting)
					</label>
					<button
						className="outline"
						disabled={busy}
						onClick={() => void mark({ action: 'read-all', kind: filter === 'all' ? undefined : filter })}
					>
						Mark filtered as read
					</button>
					{busy && <Loading label="Updating notifications…" />}
					{!visible.length && <p>No notifications.</p>}
					{visible.map((n) => (
						<article className={'nh-notification-item ' + (!n.read ? 'unread' : '')} key={n.id}>
							<strong>
								{n.kind === 'purchase' ? 'Purchase' : 'Donation'} · {n.urgency}
							</strong>
							<div>
								{n.name} · {n.quantity} units
							</div>
							<small>
								{new Date(n.time).toLocaleString()} ·{' '}
								{n.available ? 'Available in feed' : 'No longer available'}
							</small>
							<div>
								{n.available && (
									<button
										disabled={busy}
										onClick={() => {
											void mark({ action: 'read', id: n.id });
											navigate(n.kind);
											setOpen(false);
										}}
									>
										Open feed
									</button>
								)}{' '}
								{!n.read && (
									<button
										className="outline"
										disabled={busy}
										onClick={() => void mark({ action: 'read', id: n.id })}
									>
										Mark read
									</button>
								)}
							</div>
						</article>
					))}
				</section>
			)}
			{current && (
				<section className="nh-notification-toast panel" role="status">
					<strong>
						New {current.kind} request · {current.urgency}
					</strong>
					<p>
						{current.name} · {current.quantity} units
					</p>
					<button
						onClick={() => {
							void mark({ action: 'read', id: current.id });
							navigate(current.kind);
							setPopup((p) => p.slice(1));
						}}
					>
						View request feed
					</button>{' '}
					<button className="outline" onClick={() => setPopup((p) => p.slice(1))}>
						Dismiss ({popup.length})
					</button>
				</section>
			)}
		</div>
	);
}
