import React from 'react';
const paths: Record<string, string> = {
	Reports: 'M3 3v18h18 M7 16v-5 M12 16V7 M17 16V4',
	Stocktaking: 'M5 4h14v17H5z M9 4V2h6v2 M8 12l2 2 5-5',
	Dashboard: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
	'Patients & guardians':
		'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M22 21v-2a4 4 0 0 0-3-4',
	Consultations: 'M3 5h18v16H3z M7 2v6 M17 2v6 M3 10h18',
	Prescriptions: 'M5 19a5 5 0 0 1 0-7l7-7a5 5 0 0 1 7 7l-7 7a5 5 0 0 1-7 0 M8 9l7 7',
	Billing: 'M5 3h14v18l-4-2-3 2-3-2-4 2z M8 8h8 M8 12h8',
	Inventory: 'M3 7l9-4 9 4v14H3z M3 7l9 4 9-4 M12 11v10',
	Maintenance:
		'M12 2v4 M12 18v4 M2 12h4 M18 12h4 M5 5l3 3 M16 16l3 3 M5 19l3-3 M16 8l3-3 M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10',
	'AI Medication Manager': 'M4 7h16v13H4z M12 3v4 M8 12h1 M15 12h1 M8 16h8',
	'Regional settings': 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20 M2 12h20 M12 2c-6 6-6 14 0 20 M12 2c6 6 6 14 0 20',
	'Sign out': 'M10 3H3v18h7 M9 12h12 M17 8l4 4-4 4',
	'Purchase orders': 'M2 3h3l3 13h11l3-10H6 M9 21h1 M18 21h1',
	'Medication assistance': 'M12 20L4 12C-2 5 7 0 12 7c5-7 14-2 8 5z',
	Administration: 'M12 2l9 4v6c0 5-4 8-9 10-5-2-9-5-9-10V6z M8 12l3 3 5-6',
};
export function NavIcon({ name }: { name: string }) {
	const alias: Record<string, string> = {
		'Sales & Billing': 'Billing',
		'Donation feed': 'Medication assistance',
		'Purchase feed': 'Purchase orders',
		'My fulfilment': 'Inventory',
	};
	return (
		<svg
			className="nh-nav-icon"
			viewBox="0 0 24 24"
			width="20"
			height="20"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.7"
			strokeLinecap="round"
			strokeLinejoin="round"
			aria-hidden="true"
		>
			<path d={paths[alias[name] || name] || 'M4 3h16v18H4z M4 9h16 M10 9v12 M4 15h16'} />
		</svg>
	);
}
