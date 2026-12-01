import React from 'react';
export function Loading({label='Loading…'}:{label?:string}){return <div className="inline-loading" role="status" aria-live="polite"><span className="loading-spinner" aria-hidden="true"/>{label}</div>}
