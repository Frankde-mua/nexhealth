import {randomUUID} from 'node:crypto';
const purposes=['audio-recording','ai-assistance','optional-communications'];
export function consentAction(s,u,a={action:'list'}){
 if(!u?.verified||u.disabled||u.role!=='practice'||u.staffId)throw Error('Verified practice owner required');
 const patients=s.patients.filter(p=>p.owner===u.id);
 const rows=s.patientConsents||[];
 if(a.action==='list')return {events:rows.filter(r=>r.owner===u.id&&patients.some(p=>p.id===r.patientId)).slice().reverse()};
 if(a.action!=='record')throw Error('Unknown consent action');
 const p=patients.find(p=>p.id===a.patientId&&!p.archived);if(!p)throw Error('Active patient required');
 if(!purposes.includes(a.purpose)||!['granted','declined','withdrawn'].includes(a.decision)||a.confirmed!==true)throw Error('Invalid consent decision');
 if(!['patient','authorised-representative'].includes(a.authority)||typeof a.noticeVersion!=='string'||!a.noticeVersion.trim()||a.noticeVersion.length>80||typeof a.evidence!=='string'||!a.evidence.trim()||a.evidence.length>200)throw Error('Authority, notice version and evidence reference required');
 if(a.authority==='patient'&&p.dob>new Date(Date.now()-0).toISOString().slice(0,10))throw Error('Invalid patient date');
 const cutoff=new Date();cutoff.setUTCFullYear(cutoff.getUTCFullYear()-18);if(a.authority==='patient'&&(!p.dob||p.dob>cutoff.toISOString().slice(0,10)))throw Error('Representative required for minor in this register');
 const r={id:randomUUID(),owner:u.id,patientId:p.id,purpose:a.purpose,decision:a.decision,authority:a.authority,noticeVersion:a.noticeVersion.trim(),evidence:a.evidence.trim(),actor:u.id,time:new Date().toISOString()};
 (s.patientConsents??=[]).push(r);return {events:s.patientConsents.filter(x=>x.owner===u.id&&patients.some(p=>p.id===x.patientId)).slice().reverse()};
}

// Family members require their own register identity; never inherit main patient consent.
export function requireClinicalConsent(s,u,c){
 if(c.familyMemberId)throw Error('Separate family member consent is not supported; use manual consultation');
 for(const purpose of ['audio-recording','ai-assistance']){
  const latest=(s.patientConsents||[]).findLast(r=>r.owner===u.id&&r.patientId===c.patientId&&r.purpose===purpose);
  if(latest?.guardianId&&!(s.patients.find(p=>p.id===c.patientId&&p.owner===u.id)?.guardians||[]).some(g=>g.id===latest.guardianId&&g.authority==='verified'&&!g.archived))throw Error('Representative authority revoked');if(latest?.consultationId&&latest.consultationId!==c.id)throw Error('Consent belongs to another consultation');if(latest?.decision!=='granted')throw Error('Current patient register consent required: '+purpose);
 }
}
