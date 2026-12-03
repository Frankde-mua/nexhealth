import {financialReports} from './vat.mjs';
import {randomUUID} from 'node:crypto';
import {operationsAction} from './operations.mjs';
import {reserved} from './reservations.mjs';
import {settings} from './regional.mjs';
const check=(v,m)=>{if(!v)throw Error(m)};
const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const auth=u=>check(u?.verified&&u.role==='pharmacy','Verified pharmacy required');
export function stocktake(s,u,a,now=new Date().toISOString()){
 auth(u);s.stocktakes??=[];const b=(s.inventory||[]).find(b=>b.owner===u.id&&b.id===a.batchId);check(b,'Batch unavailable');
 if(a.action==='count'){check(Number.isSafeInteger(a.count)&&a.count>=0&&a.count<=1000000,'Invalid count');s.stocktakes.push({id:randomUUID(),owner:u.id,batchId:b.id,medicine:b.medication,batch:b.batch,expected:b.quantity,movementCount:(s.stock_movements||[]).filter(m=>m.owner===u.id&&m.batchId===b.id).length,count:a.count,status:'Pending',created:now});}
 else {const x=s.stocktakes.find(x=>x.id===a.id&&x.owner===u.id&&x.batchId===b.id);check(x?.status==='Pending','Pending count required');if(a.action==='cancel'){x.status='Cancelled';return;}check(a.action==='approve'&&a.attested===true&&typeof a.reason==='string'&&a.reason.trim()&&a.reason.length<=150,'Approval and reason required');check(b.quantity===x.expected&&(s.stock_movements||[]).filter(m=>m.owner===u.id&&m.batchId===b.id).length===x.movementCount,'Stock changed; recount required');check(x.count>=reserved(s,b),'Count below reserved stock');if(x.count!==x.expected)operationsAction(s,u,{type:'ops.adjust',id:b.id,delta:x.count-x.expected,reason:'Stocktake: '+a.reason},now);Object.assign(x,{status:'Approved',approved:now,actor:u.id,reason:a.reason});}
}
export function reports(s,u,prices=[],from='',to='',now=new Date().toISOString()){
 auth(u);check((!from||validDate(from))&&(!to||validDate(to))&&(!from||!to||from<=to),'Invalid date range');const own=k=>(s[k]||[]).filter(x=>x.owner===u.id);const within=d=>!!d&&(!from||d.slice(0,10)>=from)&&(!to||d.slice(0,10)<=to);const today=now.slice(0,10),cutoff=new Date(Date.parse(now)+30*86400000).toISOString().slice(0,10);
 const batches=own('inventory').map(b=>{const cost=prices.find(p=>p.code===b.medicineCode)?.cost_cents;return {id:b.id,medicine:b.medication,batch:b.batch,expiry:b.expiry,quantity:b.quantity,reserved:reserved(s,b),valueCents:Number.isSafeInteger(cost)?cost*b.quantity:null,expiryStatus:b.expiry<=today?'Expired':b.expiry<=cutoff?'Expiring soon':'Current'}});
 const sales=own('pharmacy_sales').filter(x=>within(x.issuedAt)).map(x=>({id:x.id,date:x.issuedAt,currency:x.currency,status:x.status,revenueCents:x.status==='credited'?0:x.amountCents,paidCents:x.paidCents,netCents:x.netCents??null,vatCents:x.vatCents??null,profitCents:x.status==='credited'?null:x.lines.every(l=>Number.isSafeInteger(l.costCents))?(x.netCents??x.amountCents)-x.lines.reduce((n,l)=>n+l.costCents*l.quantity,0):null}));
 const network=(s.requests||[]).flatMap(r=>(r.offers||[]).filter(o=>o.provider===u.id&&within(r.created)).map(o=>({id:o.id,date:r.created,kind:r.kind||'donation',medicine:r.name,quantity:o.qty,status:o.status,stage:o.stage})));
 return {...financialReports(own('pharmacy_sales'),within),currency:settings(s,u.id).currency,batches,sales,network,orders:own('supplier_orders').filter(x=>within(x.created)).map(x=>({id:x.id,date:x.created,supplier:x.supplierName,medicine:x.medication,ordered:x.quantity,received:x.received,status:x.status})),counts:own('stocktakes'),moves:own('stock_movements').filter(x=>within(x.time)).map(x=>({date:x.time,batch:x.batch,kind:x.kind,quantity:x.quantity,previous:x.previousBalance??null,current:x.newBalance??null}))};
}
