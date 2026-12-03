import {rows} from './maintenance.mjs';
export function billingDraft(s,u,a){
 const c=(s.consultations||[]).find(x=>x.id===a.id&&x.owner===u.id&&x.patientId===a.patientId&&(x.familyMemberId||null)===(a.familyMemberId||null));
 if(!u.verified||u.role!=='practice'||!c||!['in-progress','completed'].includes(c.status)||!(s.patients||[]).some(p=>p.id===c.patientId&&p.owner===u.id&&!p.archived))throw Error('Consultation unavailable');
 if(c.familyMemberId&&!(s.patients||[]).find(p=>p.id===c.patientId&&p.owner===u.id)?.guardians?.some(g=>g.id===c.familyMemberId&&!g.archived))throw Error('Family member unavailable');
 if((s.invoices||[]).some(x=>x.owner===u.id&&x.consultationId===c.id))throw Error('Consultation already invoiced');
 const d=c.diagnoses?.at(-1), r=c.scribes?.find(x=>x.id===d?.recordingId);
 if(!d||!r)throw Error('Confirm clinical diagnosis and plan first');
 const code=rows(s,u,'icd').find(x=>x.active&&x.code===d.code);if(!code)throw Error('Confirmed diagnosis unavailable in maintenance catalogue');
 const tariffs=rows(s,u,'tariff').filter(x=>x.active);
 const procedures=Array.isArray(a.procedures)?a.procedures:[];
 if(!procedures.length||procedures.length>50||procedures.some(x=>typeof x!=='string'||!x.trim()||x.length>500)||a.attested!==true)throw Error('Confirm performed procedures first');
 return {consultationId:c.id,patientId:c.patientId,lines:procedures.map(p=>{const matches=tariffs.filter(t=>t.description.trim().toLowerCase()===p.trim().toLowerCase());const t=matches.length===1?matches[0]:null;return {tariffId:t?.id||'',procedure:t?.code||'',icdId:code.id,diagnosis:code.code,date:c.at.slice(0,10),materials:'',quantity:1,fee:t?.feeCents==null?'':String(t.feeCents/100),discount:'0',narrative:p.trim()}})};
}
