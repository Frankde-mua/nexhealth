import {staffOwner,staffGrants} from './staff.mjs';
import {patientAction,patientView} from './patients.mjs';
import {operationsAction,operationsView} from './operations.mjs';
export const recordGrants=['billing.view','billing.create','billing.payment','billing.credit','billing.refund','billing.discount','patients.view','patients.search','patients.create','patients.edit','patients.dependants','patients.manageDependants','patients.archive'];
export function staffRecords(s,u,a,allocate){
 const owner=staffOwner(s,u), grants=staffGrants(s,u), has=k=>grants.includes(k); if(!owner||owner.role!=='practice')throw Error('Practice staff required');
 const require=k=>{if(!has(k))throw Error('Staff permission denied')};
 const identity=p=>({id:p.id,name:p.name,accountNumber:p.accountNumber,archived:!!p.archived,profile:{surname:p.profile?.surname}});
 let savedInvoiceId; const result=()=>({savedInvoiceId,patients:has('patients.view')?patientView(s,owner).map(p=>({...identity(p),dob:p.dob,profile:Object.fromEntries(Object.entries(p.profile||{}).filter(([k])=>!['allergies','chronicConditions','medicalHistory'].includes(k))),guardians:has('patients.dependants')?(p.guardians||[]).map(g=>({...identity(g),memberCode:g.memberCode,relationship:g.relationship,contact:g.contact,authority:g.authority})):[]})):[],lookup:has('patients.search')||has('billing.create')?patientView(s,owner).filter(p=>!p.archived).map(p=>({...identity(p),guardians:(p.guardians||[]).filter(g=>!g.archived).map(g=>({...identity(g),memberCode:g.memberCode}))})):[],invoices:has('billing.view')?operationsView(s,owner).invoices.map(({id,patientId,patientName,accountNumber,memberCode,issuedAt,description,currency,amountCents,paidCents,status,claim,credits,refunds})=>({id,patientId,patientName,accountNumber,memberCode,issuedAt,description,currency,amountCents,paidCents,status,claim,credits,refunds})):[]});
 if(!a)return result();
 const k=({'patient.create':'patients.create','patient.update':'patients.edit','patient.guardian':'patients.manageDependants','patient.revoke':'patients.manageDependants','patient.archive':'patients.archive','patient.unarchive':'patients.archive','ops.invoice':'billing.create','ops.claimDecision':'billing.create','ops.claimGenerate':'billing.create','ops.payment':'billing.payment','ops.allocatePayment':'billing.payment','ops.credit':'billing.credit','ops.refund':'billing.refund'})[a.type]; if(!k)throw Error('Staff permission denied');require(k);
 if(a.type.startsWith('patient.')){if(a.type!=='patient.create')require('patients.view');if(k==='patients.manageDependants')require('patients.dependants');patientAction(s,owner,a,undefined,true);}
 else {if(a.type!=='ops.invoice')require('billing.view');if(a.consultationId)throw Error('Consultation-linked billing requires owner');if(a.lines?.some(l=>Number(l.discountBps||0)!==0))require('billing.discount');const saved=operationsAction(s,owner,a);if(a.type==='ops.invoice')savedInvoiceId=saved.id;}
 s.staffAudit??=[];s.staffAudit.push({actor:owner.id,staffId:u.id,target:a.id||a.patientId||null,action:a.type,time:new Date().toISOString()});
 return allocate?Promise.resolve(allocate()).then(result):result();
}
