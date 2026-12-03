import {vatTotals} from './vat.mjs';
import {available} from './reservations.mjs';
import {randomUUID} from 'node:crypto';
import {settings} from './regional.mjs';
import {operationsAction} from './operations.mjs';
const check=(v,m)=>{if(!v)throw Error(m)};
const auth=u=>check(u?.verified&&u.role==='pharmacy','Verified pharmacy required');
const text=(v,n=200)=>typeof v==='string'&&v.trim()&&v.length<=n;
const int=(v,min=1,max=100000000)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
export function salesView(s,u){auth(u);return {customers:(s.pharmacy_customers||[]).filter(x=>x.owner===u.id),sales:(s.pharmacy_sales||[]).filter(x=>x.owner===u.id),batches:(s.inventory||[]).filter(x=>x.owner===u.id),currency:settings(s,u.id).currency,vatSettings:settings(s,u.id)}}
export function salesAction(s,u,a,medicines=[],now=new Date().toISOString()){
 auth(u);s.pharmacy_customers??=[];s.pharmacy_sales??=[];
 const own=(k,id)=>{const x=s[k].find(x=>x.id===id&&x.owner===u.id);check(x,'Record unavailable');return x};
 if(a.action==='customer'){check(text(a.name),'Customer name required');const fields={name:a.name.trim()};for(const k of ['phone','email']){check(typeof(a[k]??'')==='string'&&(a[k]??'').length<=200,'Invalid contact');fields[k]=a[k]||''}if(a.id)Object.assign(own('pharmacy_customers',a.id),fields);else s.pharmacy_customers.push({id:randomUUID(),owner:u.id,...fields});}
 else if(a.action==='sale'){
 check(text(a.requestId)&&a.attested===true,'Confirm authorised sale');const existing=s.pharmacy_sales.find(x=>x.owner===u.id&&x.requestId===a.requestId);if(existing)return {...salesView(s,u),savedId:existing.id};
 const customer=a.customerId?own('pharmacy_customers',a.customerId):null;check(Array.isArray(a.lines)&&a.lines.length>0&&a.lines.length<=50,'Valid sale lines required');const used=new Map();
 const lines=a.lines.map(l=>{const b=(s.inventory||[]).find(x=>x.owner===u.id&&x.id===l.batchId);const m=medicines.find(x=>x.code===b?.medicineCode);check(b&&m&&(!m.owner||m.owner===u.id)&&b.expiry>now.slice(0,10)&&int(l.quantity,1,1000000)&&int(m.selling_cents,0)&&l.expectedPrice===m.selling_cents,'Valid unexpired batch and current selling price required');const q=(used.get(b.id)||0)+l.quantity;check(q<=available(s,b),'Insufficient stock');used.set(b.id,q);return {batchId:b.id,batch:b.batch,medicineCode:m.code,description:m.english,quantity:l.quantity,costCents:Number.isSafeInteger(m.cost_cents)?m.cost_cents:null,feeCents:m.selling_cents,amountCents:l.quantity*m.selling_cents,date:now.slice(0,10),materials:`Batch ${b.batch}`}});
 const amountCents=lines.reduce((n,l)=>n+l.amountCents,0);check(int(amountCents),'Invalid total');const id=randomUUID();for(const [batchId,quantity] of used)operationsAction(s,u,{type:'ops.issueInventory',id:batchId,quantity,attested:true,reference:`Pharmacy sale ${id}`},now);
 s.pharmacy_sales.push({id,owner:u.id,requestId:a.requestId,customerId:customer?.id||null,customerName:customer?.name||'Walk-in customer',pharmacyName:u.name,issuedAt:now,currency:settings(s,u.id).currency,lines,...vatTotals(amountCents,settings(s,u.id)),paidCents:0,payments:[],credits:[],status:'open'});return {...salesView(s,u),savedId:id};
 }else{const x=own('pharmacy_sales',a.id);if(a.action==='payment'){check(x.status==='open'&&int(a.amountCents,1,x.amountCents-x.paidCents)&&['Cash','Card','EFT'].includes(a.method)&&text(a.reference)&&!x.payments.some(p=>p.reference===a.reference),'Invalid or duplicate payment');x.paidCents+=a.amountCents;x.payments.push({amountCents:a.amountCents,method:a.method,reference:a.reference,time:now});if(x.paidCents===x.amountCents)x.status='paid';}else if(a.action==='credit'){check(x.status==='open'&&x.paidCents===0&&text(a.reason)&&a.attested===true,'Only unpaid invoices may be fully credited; authorisation required');x.credits.push({id:randomUUID(),amountCents:x.amountCents,netCents:x.netCents,vatCents:x.vatCents,vatRate:x.vatRate,reason:a.reason,time:now});x.status='credited';}else throw Error('Unknown sales action');}
 return salesView(s,u);
}
