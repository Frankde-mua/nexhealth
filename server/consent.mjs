import {randomUUID} from 'node:crypto';
import {minorAt,validRecordingConsent} from './safety.mjs';
export const recordingPurposes=['audio-recording','ai-assistance'];
const purposes=[...recordingPurposes,'optional-communications'];
export function consentAction(s,u,a={action:'list'},now=new Date().toISOString()){
 if(!u?.verified||u.disabled||u.role!=='practice'||u.staffId)throw Error('Verified practice owner required');
 const patients=s.patients.filter(p=>p.owner===u.id);
 const rows=s.patientConsents||[];
 if(a.action==='list')return {events:rows.filter(r=>r.owner===u.id&&patients.some(p=>p.id===r.patientId)).slice().reverse()};
 if(a.action!=='record')throw Error('Unknown consent action');
 const p=patients.find(p=>p.id===a.patientId&&!p.archived);if(!p)throw Error('Active patient required');
 if(!purposes.includes(a.purpose)||!['granted','declined','withdrawn'].includes(a.decision)||a.confirmed!==true)throw Error('Invalid consent decision');
 if(!['patient','authorised-representative'].includes(a.authority)||typeof a.noticeVersion!=='string'||!a.noticeVersion.trim()||a.noticeVersion.length>80||typeof a.evidence!=='string'||!a.evidence.trim()||a.evidence.length>200)throw Error('Authority, notice version and evidence reference required');
 if(a.authority==='patient'&&minorAt(p.dob,now)!==false)throw Error('Representative required for minor or invalid birth date in this register');
 const r={id:randomUUID(),owner:u.id,patientId:p.id,purpose:a.purpose,decision:a.decision,authority:a.authority,noticeVersion:a.noticeVersion.trim(),evidence:a.evidence.trim(),actor:u.id,time:now};
 (s.patientConsents??=[]).push(r);return {events:s.patientConsents.filter(x=>x.owner===u.id&&patients.some(p=>p.id===x.patientId)).slice().reverse()};
}

// Family members require their own register identity; never inherit main patient consent.
export function registerScopeStatus(s,u,c,purpose){
 const p=(s.patients||[]).find(p=>p.id===c.patientId&&p.owner===u.id&&!p.archived);
 if(c.familyMemberId)return {purpose,decision:'unavailable',reason:'Separate family member consent is not supported; use manual consultation'};
 if(!p)return {purpose,decision:'unavailable',reason:'Active patient required'};
 const latest=(s.patientConsents||[]).findLast(r=>r.owner===u.id&&r.patientId===c.patientId&&r.purpose===purpose);
 const base={purpose,decision:latest?.decision||'missing',time:latest?.time};
 if(latest?.guardianId&&!(p.guardians||[]).some(g=>g.id===latest.guardianId&&g.authority==='verified'&&!g.archived&&minorAt(g.dob)===false))return {...base,decision:'invalid',reason:'Representative authority revoked or invalid'};
 if(latest?.consultationId&&latest.consultationId!==c.id)return {...base,decision:'other-consultation',reason:'Consent belongs to another consultation'};
 if(latest?.decision!=='granted')return {...base,reason:'Current patient register consent required: '+purpose};
 return base;
}
export function requireClinicalConsent(s,u,c){
 for(const purpose of recordingPurposes){
  const status=registerScopeStatus(s,u,c,purpose);
  if(status.decision!=='granted')throw Error(status.reason);
 }
}
export function recordingConsentStatus(s,u,c,p){
 const scopes=recordingPurposes.map(purpose=>registerScopeStatus(s,u,c,purpose));
 const consultationConsent=validRecordingConsent(c,p);
 const active=c.status==='in-progress';
 return {scopes,consultationConsent,active,allowed:active&&consultationConsent&&scopes.every(x=>x.decision==='granted')};
}
