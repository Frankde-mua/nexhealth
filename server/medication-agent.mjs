import {available as batchAvailable} from './reservations.mjs';
import {randomUUID} from 'node:crypto';
import {apply} from './network.mjs';
const check=(v,m)=>{if(!v)throw Error(m)};
const key=x=>x.medicineCode||[x.medication||x.name,x.strength].map(v=>String(v).trim().toLowerCase()).join('|');
export function monitorMedication(s,now=new Date().toISOString()){
 s.medicationPolicies??=[];s.medicationAlerts??=[];
 for(const p of s.medicationPolicies){
 if(!s.users.some(u=>u.id===p.owner&&u.verified&&['practice','pharmacy'].includes(u.role)))continue;
 const available=(s.inventory||[]).filter(b=>b.owner===p.owner&&key(b)===key(p)&&b.expiry>now.slice(0,10)).reduce((n,b)=>n+Math.max(0,batchAvailable(s,b)),0);
 const open=s.requests.find(r=>r.owner===p.owner&&key(r)===key(p)&&r.offers.filter(o=>o.status==='Accepted'&&o.stage===6).reduce((n,o)=>n+o.qty,0)<r.required);
 let a=s.medicationAlerts.find(a=>a.policyId===p.id&&a.status==='pending');
 if(!p.enabled||available>p.minimum||open){if(a)a.status='resolved';continue;}
 if(!a){a={id:randomUUID(),owner:p.owner,policyId:p.id,status:'pending',created:now};s.medicationAlerts.push(a)}
 Object.assign(a,{medicineCode:p.medicineCode,medication:p.medication,strength:p.strength,available,minimum:p.minimum,quantity:p.quantity,critical:p.critical,importance:p.importance,paediatric:p.paediatric});
 }
}
export function medicationView(s,u){if(!u.verified||!['practice','pharmacy'].includes(u.role))return {policies:[],alerts:[]};return {policies:(s.medicationPolicies||[]).filter(p=>p.owner===u.id),alerts:(s.medicationAlerts||[]).filter(a=>a.owner===u.id)}}
export function medicationAction(s,u,a,now=new Date().toISOString()){
 check(u?.verified&&['practice','pharmacy'].includes(u.role),'Verified provider required');s.medicationPolicies??=[];s.medicationAlerts??=[];
 if(a.type==='agent.policy'){const b=a.catalogueMedicine||(s.inventory||[]).find(b=>b.id===a.batchId&&b.owner===u.id);check(b,'Medicine required');const importance=a.importance??(a.critical?'Critical':'Normal');check(['Critical','High','Normal','Low','Unclassified'].includes(importance),'Invalid importance');check(Number.isSafeInteger(a.minimum)&&a.minimum>=0&&Number.isSafeInteger(a.quantity)&&a.quantity>0&&a.quantity<=100000,'Invalid stock thresholds');let p=s.medicationPolicies.find(p=>p.owner===u.id&&key(p)===key(b));if(!p){p={id:randomUUID(),owner:u.id,medicineCode:b.medicineCode,medication:b.medication,strength:b.strength};s.medicationPolicies.push(p)}Object.assign(p,{minimum:a.minimum,quantity:a.quantity,importance,critical:importance==='Critical',paediatric:a.paediatric===true,enabled:a.enabled===true&&importance!=='Unclassified'});monitorMedication(s,now);return;}
 if(a.type==='agent.approve'){check(u.role==='practice','Practice required');monitorMedication(s,now);const alert=s.medicationAlerts.find(x=>x.id===a.id&&x.owner===u.id&&x.status==='pending');check(alert,'Shortage no longer pending');check(['donation','purchase'].includes(a.kind),'Invalid request kind');apply(s,u,{type:'create',kind:a.kind,medicineCode:alert.medicineCode,name:alert.medication,strength:alert.strength,location:a.location,prescriptionRef:a.prescriptionRef,required:a.quantity,urgency:alert.critical?'Critical':'Routine',authorized:a.authorized},now);const r=s.requests.at(-1);r.agentManaged=true;r.replenishment=true;alert.status='approved';alert.requestId=r.id;return;}
 throw Error('Unknown agent action');
}
export function receiveReplenishment(s,u,a,now=new Date().toISOString()){
 const r=s.requests.find(r=>r.id===a.id&&r.owner===u.id&&!r.linkedPrescription);const o=r?.offers.find(o=>o.id===a.offerId);
 check(u.verified&&u.role==='practice'&&(r?.replenishment||o?.stockBatchId)&&o?.status==='Accepted'&&o.stage===3&&a.attested===true,'Dispatch and physical receipt confirmation required');check(o.expiry>now.slice(0,10),'Expired medication');const received=o.receivedQuantity||0;const qty=a.quantity??o.qty;check(Number.isSafeInteger(qty)&&qty>0&&qty<=o.qty-received,'Quantity exceeds outstanding delivery');check(received===0||a.expectedReceived===received,'Stale receipt; refresh delivery');if(a.expectedReceived!==undefined)check(a.expectedReceived===received,'Stale receipt');s.inventory??=[];s.stock_movements??=[];
 let b=s.inventory.find(b=>b.owner===u.id&&key(b)===key(r)&&b.batch===o.batch);check(!b||b.expiry===o.expiry,'Batch expiry conflict');if(!b){b={id:randomUUID(),owner:u.id,medicineCode:r.medicineCode,medication:r.name,strength:r.strength,batch:o.batch,expiry:o.expiry,quantity:0,history:[]};s.inventory.push(b)}const previousBalance=b.quantity;check(Number.isSafeInteger(previousBalance+qty)&&previousBalance+qty<=1000000,'Stock limit exceeded');b.quantity+=qty;b.history??=[];b.history.push({actor:u.id,time:now,action:'Confirmed replenishment receipt'});o.receivedQuantity=received+qty;if(o.receivedQuantity===o.qty)o.stage=6;o.updated=now;s.stock_movements.push({id:randomUUID(),owner:u.id,batchId:b.id,requestId:r.id,offerId:o.id,quantity:qty,previousBalance,newBalance:b.quantity,medicineCode:b.medicineCode,batch:b.batch,kind:'receipt',time:now,actor:u.id});s.events.push({time:now,actor:u.id,requestId:r.id,message:'Stock received and inventory updated'});monitorMedication(s,now);
}
