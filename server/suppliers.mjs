import {randomUUID} from 'node:crypto';
import {operationsAction} from './operations.mjs';
const check=(v,m)=>{if(!v)throw Error(m)};
const text=(v,n=200)=>typeof v==='string'&&v.trim()&&v.length<=n;
const qty=v=>Number.isSafeInteger(v)&&v>0&&v<=1000000;
const auth=u=>check(u?.verified&&u.role==='pharmacy','Verified pharmacy required');
export function supplierView(s,u){auth(u);return {suppliers:(s.suppliers||[]).filter(x=>x.owner===u.id),orders:(s.supplier_orders||[]).filter(x=>x.owner===u.id)}}
export function supplierAction(s,u,a,medicine,now=new Date().toISOString()){
 auth(u);s.suppliers??=[];s.supplier_orders??=[];
 const own=(k,id)=>{const x=s[k].find(x=>x.id===id&&x.owner===u.id);check(x,'Record unavailable');return x};
 if(a.action==='saveSupplier'){
  check(text(a.name),'Supplier name required');const fields={name:a.name.trim()};for(const k of ['email','phone','address']){check(typeof (a[k]??'')==='string'&&(a[k]??'').length<=500,'Invalid contact details');fields[k]=(a[k]??'').trim()}
  if(a.id)Object.assign(own('suppliers',a.id),fields);else s.suppliers.push({id:randomUUID(),owner:u.id,...fields});
 }else if(a.action==='createOrder'){
  const supplier=own('suppliers',a.supplierId);check(medicine&&medicine.code===a.medicineCode&&(!medicine.owner||medicine.owner===u.id)&&qty(a.quantity),'Valid medicine and quantity required');
  s.supplier_orders.push({id:randomUUID(),owner:u.id,supplierId:supplier.id,supplierName:supplier.name,medicineCode:medicine.code,medication:medicine.english,strength:medicine.strength||'',quantity:a.quantity,received:0,status:'Draft',created:now,receipts:[]});
 }else{
  const o=own('supplier_orders',a.id);
  if(a.action==='place'){check(o.status==='Draft','Draft required');o.status='Ordered'}
  else if(a.action==='cancel'){check(['Draft','Ordered','Partially Received'].includes(o.status),'Order cannot be cancelled');o.status='Cancelled'}
  else if(a.action==='receive'){
   check(['Ordered','Partially Received'].includes(o.status)&&a.expectedReceived===o.received&&qty(a.quantity)&&a.quantity<=o.quantity-o.received&&a.attested===true&&text(a.invoice)&&text(a.receiptId),'Confirm valid outstanding receipt');
   check(!o.receipts.some(r=>r.receiptId===a.receiptId),'Duplicate receipt');
   const reference=`Supplier order ${o.id}/${a.receiptId}`;const b=operationsAction(s,u,{type:'ops.stock',medicineCode:o.medicineCode,medication:o.medication,strength:o.strength,quantity:a.quantity,batch:a.batch,expiry:a.expiry,attested:true,supplier:o.supplierName,reference},now);
   o.received+=a.quantity;o.status=o.received===o.quantity?'Received':'Partially Received';o.receipts.push({receiptId:a.receiptId,invoice:a.invoice,quantity:a.quantity,batch:a.batch,expiry:a.expiry,batchId:b.id,reference,time:now});
  }else throw Error('Unknown supplier action');
 }
 return supplierView(s,u);
}
