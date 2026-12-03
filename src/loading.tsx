import React from 'react';
export function NexHealthLoader({ label = 'Loading NexHealth…', full = false }: { label?: string; full?: boolean }) {
	return (
		<div className={'nh-loader ' + (full ? 'nh-loader-full' : '')} role="status" aria-live="polite">
			<div className="nh-loader-brand">
				Nex<span>Health</span>
			</div>
			{full && <small>care without boundries</small>}
			<div className="nh-loader-track" aria-hidden="true">
				<i />
			</div>
			<span className="nh-loader-message">{label}</span>
		</div>
	);
}
export const Loading = NexHealthLoader;
