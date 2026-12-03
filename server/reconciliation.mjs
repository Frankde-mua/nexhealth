import {balance} from './credits.mjs';
export function reconcile(s,u){
 if(!u?.verified||!['practice','pharmacy'].includes(u.role))throw Error('Verified provider required');
 const issues=[],groups=new Map();
 for(const x of (s[u.role==='practice'?'invoices':'pharmacy_sales']||[]).filter(x=>x.owner===u.id)){
 const flag=(code)=>issues.push({invoiceId:x.id,code});
 const valid=n=>Number.isSafeInteger(n)&&n>=0;
 const entries=[...(x.payments||[]),...(x.credits||[]),...(x.refunds||[])];
 if(!valid(x.amountCents)||!valid(x.paidCents??0)||entries.some(a=>!valid(a.amountCents))){flag('INVALID_AMOUNT');continue;}
 const sum=k=>(x[k]||[]).reduce((n,a)=>n+a.amountCents,0);
 if(sum('payments')-sum('refunds')!==(x.paidCents||0))flag('PAYMENT_HISTORY_MISMATCH');
 if(!valid(x.netCents)||!valid(x.vatCents)||x.netCents+x.vatCents!==x.amountCents)flag('VAT_BREAKDOWN_UNKNOWN');
 if(sum('credits')>x.amountCents)flag('EXCESS_CREDIT');
 if(sum('refunds')>sum('payments'))flag('EXCESS_REFUND');
 if(entries.some(a=>!a.time||!Number.isFinite(Date.parse(a.time))))flag('UNDATED_TRANSACTION');
 const refs=entries.map(a=>a.reference).filter(Boolean);if(new Set(refs).size!==refs.length)flag('DUPLICATE_REFERENCE');
 const b=balance(x);if(!Number.isSafeInteger(b)){flag('INVALID_BALANCE');continue;}
 if((x.status==='open'&&b<=0)||(['paid','credited'].includes(x.status)&&b!==0)||(x.status==='refund-due'&&b>=0))flag('STATUS_MISMATCH');
 const currency=x.currency||'ZAR',g=groups.get(currency)||{currency,invoices:0,grossCents:0,creditCents:0,paidCents:0,balanceCents:0};g.invoices++;g.grossCents+=x.amountCents;g.creditCents+=sum('credits');g.paidCents+=x.paidCents||0;g.balanceCents+=b;groups.set(currency,g);
 }return {groups:[...groups.values()],issues};
}
