import React, { useEffect, useRef, useState } from 'react';
async function api(a: object) {
	const r = await fetch('/api/video', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(a),
	});
	const j = await r.json();
	if (!r.ok) throw Error(j.error);
	return j;
}
export function VideoRoom({
	id,
	guest,
	active = true,
	consented = false,
	refresh = () => {},
}: {
	id?: string;
	guest?: { room: string; token: string };
	active?: boolean;
	consented?: boolean;
	refresh?: () => void;
}) {
	const local = useRef<HTMLVideoElement>(null),
		remote = useRef<HTMLVideoElement>(null),
		pc = useRef<RTCPeerConnection | null>(null),
		media = useRef<MediaStream | null>(null),
		other = useRef<MediaStream | null>(null),
		timer = useRef<ReturnType<typeof setInterval> | null>(null),
		auth = useRef<{ room: string; key?: string } | null>(null),
		rec = useRef<MediaRecorder | null>(null),
		ctx = useRef<AudioContext | null>(null),
		allowed = useRef(false),
		live = useRef(false);
	allowed.current = active && consented;
	const [link, setLink] = useState(''),
		[status, setStatus] = useState('idle'),
		[error, setError] = useState(''),
		[blob, setBlob] = useState<Blob | null>(null),
		[recording, setRecording] = useState(false);
	function cleanup() {
		live.current = false;
		if (timer.current) clearInterval(timer.current);
		timer.current = null;
		if (rec.current?.state === 'recording') rec.current.stop();
		pc.current?.close();
		media.current?.getTracks().forEach((t) => t.stop());
		other.current?.getTracks().forEach((t) => t.stop());
		void ctx.current?.close();
		pc.current = null;
		media.current = null;
		other.current = null;
		setRecording(false);
	}
	useEffect(
		() => () => {
			cleanup();
		},
		[]
	);
	useEffect(() => {
		if (!active) cleanup();
		if (!allowed.current) {
			if (rec.current?.state === 'recording') rec.current.stop();
			setBlob(null);
		}
	}, [active, consented]);
	async function start() {
		setError('');
		setStatus('connecting');
		live.current = true;
		try {
			const m = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
			if (!live.current) {
				m.getTracks().forEach((t) => t.stop());
				return;
			}
			media.current = m;
			if (local.current) local.current.srcObject = m;
			const j = guest ? await api({ action: 'join', ...guest }) : await api({ action: 'create', id });
			const room = guest?.room || j.id;
			auth.current = { room, ...(guest ? { key: j.key } : {}) };
			if (!guest) setLink(location.origin + '/#video=' + room + '.' + j.token);
			else history.replaceState(null, '', location.pathname + '#guest');
			const p = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
			pc.current = p;
			m.getTracks().forEach((t) => p.addTrack(t, m));
			const signal = (kind: string, data: unknown) => api({ ...auth.current, action: 'signal', kind, data });
			p.onicecandidate = (e) => {
				if (e.candidate) void signal('candidate', e.candidate.toJSON()).catch((e) => setError(String(e)));
			};
			p.ontrack = (e) => {
				other.current = e.streams[0];
				if (remote.current) remote.current.srcObject = e.streams[0];
			};
			p.onconnectionstatechange = () => setStatus(p.connectionState);
			let after = 0,
				offered = false,
				polling = false;
			const pending: RTCIceCandidateInit[] = [];
			async function poll() {
				if (polling || !live.current) return;
				polling = true;
				try {
					const x = await api({ ...auth.current, action: 'poll', after });
					if (!guest && x.joined && !offered) {
						offered = true;
						await p.setLocalDescription(await p.createOffer());
						await signal('offer', p.localDescription);
					}
					for (const s of x.signals) {
						if (s.kind === 'candidate') {
							if (p.remoteDescription) await p.addIceCandidate(s.data);
							else pending.push(s.data);
						} else {
							await p.setRemoteDescription(s.data);
							for (const c of pending.splice(0)) await p.addIceCandidate(c);
							if (s.kind === 'offer') {
								await p.setLocalDescription(await p.createAnswer());
								await signal('answer', p.localDescription);
							}
						}
						after = s.seq;
					}
				} catch (e) {
					setError(String(e));
					cleanup();
					setStatus('ended');
				} finally {
					polling = false;
				}
			}
			timer.current = setInterval(() => void poll(), 1000);
			void poll();
			setStatus('waiting for connection');
		} catch (e) {
			cleanup();
			setStatus('ended');
			setError(String(e));
		}
	}
	function record() {
		try {
			if (!allowed.current || !media.current || !other.current)
				throw Error('Both participants and recording consent required');
			const c = new AudioContext();
			ctx.current = c;
			const dest = c.createMediaStreamDestination();
			for (const m of [media.current, other.current]) c.createMediaStreamSource(m).connect(dest);
			const r = new MediaRecorder(dest.stream);
			rec.current = r;
			const chunks: Blob[] = [];
			r.ondataavailable = (e) => {
				if (e.data.size) chunks.push(e.data);
			};
			r.onstop = () => {
				setRecording(false);
				if (allowed.current) setBlob(new Blob(chunks, { type: r.mimeType }));
				void c.close().catch(() => {});
			};
			r.start(1000);
			setRecording(true);
		} catch (e) {
			setError(String(e));
		}
	}
	async function save() {
		if (!blob || !allowed.current) return;
		try {
			const r = await fetch('/api/scribe', {
				method: 'POST',
				headers: { 'Content-Type': blob.type, 'X-Consultation-Id': id! },
				body: blob,
			});
			const j = await r.json();
			if (!r.ok) throw Error(j.error);
			setBlob(null);
			refresh();
		} catch (e) {
			setError(String(e));
		}
	}
	return (
		<section className="panel">
			<h3>Remote video consultation</h3>
			<p>
				Fictional testing only. Verify participant identity and consent before discussing clinical information.
				Audio recording only, not video recording.
			</p>
			<p>{status}</p>
			<video ref={local} autoPlay muted playsInline style={{ width: '45%' }} />
			<video ref={remote} autoPlay playsInline style={{ width: '45%' }} />
			{status === 'idle' && active && (
				<button onClick={() => void start()}>
					{guest ? 'Join consultation' : 'Create invitation and start camera'}
				</button>
			)}
			{link && (
				<p>
					<input readOnly value={link} />
					<button onClick={() => void navigator.clipboard.writeText(link)}>Copy private invitation</button>
				</p>
			)}
			{!['idle', 'ended'].includes(status) && (
				<button
					onClick={() => {
						if (auth.current) void api({ ...auth.current, action: 'end' }).catch(() => {});
						cleanup();
						setStatus('ended');
						setLink('');
					}}
				>
					End call
				</button>
			)}
			{!guest && allowed.current && status === 'connected' && !recording && (
				<button onClick={record}>Record both voices (confirm participant informed)</button>
			)}
			{recording && <button onClick={() => rec.current?.stop()}>Stop audio recording</button>}
			{blob && allowed.current && <button onClick={() => void save()}>Save audio and generate AI notes</button>}
			{error && <p role="alert">{error}</p>}
		</section>
	);
}
const match = location.hash.match(/^#video=([a-f0-9]{32})\.([a-f0-9]{64})$/);
export const guestInvite = match ? { room: match[1], token: match[2] } : null;
