import {randomUUID} from 'node:crypto';
export const credited=x=>(x.credits||[]).reduce((n,c)=>n+c.amountCents,0);
export const balance=x=>x.amountCents-credited(x)-(x.paidCents||0);
export function adjustment(x,a,actor,time){
 const check=(v,m)=>{if(!v)throw Error(m)};
 check(a.attested===true&&typeof a.reason==='string'&&a.reason.trim()&&a.reason.length<=500,'Authorisation and reason required');
 check(typeof a.reference==='string'&&a.reference.trim()&&a.reference.length<=200,'Reference required');
 check(![...(x.credits||[]),...(x.refunds||[])].some(c=>c.reference===a.reference),'Duplicate adjustment reference');
 const n=a.amountCents;check(Number.isSafeInteger(n)&&n>0,'Invalid amount');
 const entry={id:randomUUID(),reference:a.reference,reason:a.reason,amountCents:n,actor,time};
 if(a.type==='ops.credit'){
 const prior=credited(x);check(n<=x.amountCents-prior,'Credit exceeds invoice');
 check(Number.isSafeInteger(x.vatCents)&&Number.isSafeInteger(x.netCents)&&x.netCents+x.vatCents===x.amountCents,'Original VAT breakdown unavailable');
 const vat=Math.round((prior+n)*x.vatCents/x.amountCents)-Math.round(prior*x.vatCents/x.amountCents);
 Object.assign(entry,{vatCents:vat,netCents:n-vat,vatRate:x.vatRate});(x.credits??=[]).push(entry);
 }else{check(a.type==='ops.refund'&&n<=Math.max(0,-balance(x))&&n<=x.paidCents,'Refund exceeds available credit');(x.refunds??=[]).push(entry);x.paidCents-=n;}
 x.status=balance(x)<0?'refund-due':balance(x)>0?'open':credited(x)===x.amountCents?'credited':'paid';return entry;
}
