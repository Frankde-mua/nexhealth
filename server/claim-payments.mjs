import {randomUUID} from 'node:crypto';
import {balance} from './credits.mjs';
export function reconcileClaimPayment(s,u,x,a,now){
 const check=(v,m)=>{if(!v)throw Error(m)};
 check(u.role==='practice'&&u.verified&&!u.disabled&&x.owner===u.id,'Operation not permitted');
 check(x.claim?.medicalAidCode&&x.claim.status!=='not-required','Medical aid claim required');
 check(a.mode==='actual'&&a.attested===true,'Confirm actual funds received independently of simulation');
 const ref=typeof a.reference==='string'?a.reference.trim():'';
 check(ref.length>0&&ref.length<=200&&!/[\x00-\x1f\x7f]/.test(ref),'Valid unique payment reference required');
 check(!/^SIM[-:]/i.test(ref),'Simulation references cannot be used for payments');
 check(a.currency===(x.currency||'ZAR'),'Currency mismatch');
 check(!s.invoices.some(i=>i.owner===u.id&&(i.payments||[]).some(p=>String(p.reference).trim().toLowerCase()===ref.toLowerCase())),'Duplicate payment reference');
 check(x.status==='open'&&Number.isSafeInteger(a.amountCents)&&a.amountCents>0&&a.amountCents<=balance(x),'Payment exceeds outstanding balance or is invalid');
 const receiptId=randomUUID();
 const p={receiptId,amountCents:a.amountCents,reference:ref,time:now,actor:u.id,method:'Medical aid',source:'claim-remittance'};
 x.paidCents=(x.paidCents||0)+p.amountCents;(x.payments??=[]).push(p);
 if(balance(x)===0)x.status='paid';
 (x.history??=[]).push({actor:u.id,time:now,action:'Actual medical aid payment allocated: '+receiptId});
 return p;
}
