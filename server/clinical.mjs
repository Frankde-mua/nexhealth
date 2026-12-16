import {consentAction,recordingPurposes} from './consent.mjs';
import {minorAt} from './safety.mjs';
import {randomUUID} from 'node:crypto';
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const text=(v,max=4000)=>typeof v==='string'&&v.trim().length>0&&v.length<=max;
const validColour=v=>v===null||typeof v==='string'&&/^#[0-9a-fA-F]{6}$/.test(v);
export function clinicalView(s,u){return u.verified&&u.role==='practice'?(s.consultations||[]).filter(c=>c.owner===u.id):[]}
export function clinicalAction(s,u,a,now=new Date().toISOString(),actorId=u.id){
 check(u.verified&&u.role==='practice','Verified practice required');s.consultations??=[];
 const p=(s.patients||[]).find(p=>p.id===a.patientId&&p.owner===u.id&&!p.archived);check(p,'Active patient required');
 const member=a.familyMemberId?(p.guardians||[]).find(g=>g.id===a.familyMemberId&&!g.archived):null;
 if(a.type==='clinical.schedule')check(!a.familyMemberId||member,'Active family member required');
 const audit=(c,action)=>c.history.push({time:now,actor:actorId,action});
 if(a.type==='clinical.schedule'){
 check(typeof a.at==='string'&&Number.isFinite(Date.parse(a.at))&&/Z$|[+-]\d\d:\d\d$/.test(a.at),'Appointment time with timezone required');check(['remote','in-person'].includes(a.mode)&&text(a.reason,500),'Valid appointment details required');
 check(a.colour===undefined||validColour(a.colour),'Invalid appointment colour');
 const c={colour:a.colour??null,id:randomUUID(),owner:u.id,patientId:p.id,familyMemberId:member?.id||null,accountNumber:p.accountNumber,memberCode:member?.memberCode||'00',at:new Date(a.at).toISOString(),mode:a.mode,reason:a.reason,status:'scheduled',notes:[],consents:[],history:[]};s.consultations.push(c);audit(c,'Scheduled');return;
 }
 const c=s.consultations.find(c=>c.id===a.id&&c.owner===u.id&&c.patientId===p.id);check(c,'Consultation not found');check(!c.familyMemberId||(p.guardians||[]).some(g=>g.id===c.familyMemberId&&!g.archived),'Active family member required');
 if(a.type==='clinical.colour'){check(validColour(a.colour),'Invalid appointment colour');c.colour=a.colour;audit(c,'Appointment colour changed');return;}
 if(a.type==='clinical.reschedule'){
 check(c.status==='scheduled','Only scheduled consultations can be rescheduled');
 check(typeof a.at==='string'&&Number.isFinite(Date.parse(a.at))&&/Z$|[+-]\d\d:\d\d$/.test(a.at),'Appointment time with timezone required');
 const previous=c.at;c.at=new Date(a.at).toISOString();audit(c,`Rescheduled from ${previous} to ${c.at}`);return;
 }
 if(a.type==='clinical.approveScribe'){
 check(c.status==='in-progress'&&a.attested===true,'Active consultation and practitioner approval required');const d=(c.scribes||[]).find(x=>x.id===a.recordingId);check(d&&!d.approval,'Unapproved draft required');check(text(a.assessment)&&text(a.plan),'Reviewed assessment and plan required');for(const category of ['assessment','plan'])c.notes.push({id:randomUUID(),category,note:a[category],actor:actorId,time:now});d.approval={actor:actorId,time:now,assessment:a.assessment,plan:a.plan};audit(c,'AI draft reviewed and approved');return;
 }
 if(a.type==='clinical.note'){
 check(c.status==='scheduled'||c.status==='in-progress','Consultation closed');check(['history','allergies','vitals','assessment','plan'].includes(a.category)&&text(a.note),'Valid clinical note required');c.notes.push({id:randomUUID(),category:a.category,note:a.note,actor:actorId,time:now});audit(c,'Note recorded');return;
 }
 if(a.type==='clinical.consent'){
 check(c.status==='scheduled'||c.status==='in-progress','Consultation closed');check(['patient','guardian'].includes(a.by)&&['granted','declined','withdrawn'].includes(a.decision)&&text(a.scope,500)&&a.attested===true,'Consent details and attestation required');
 if(a.by==='guardian')check(!c.familyMemberId&&(p.guardians||[]).some(g=>g.id===a.guardianId&&!g.archived&&g.authority==='verified'),'Verified guardian required');
 if(a.scope==='audio-recording-and-ai'&&a.decision==='granted'){const recipient=c.familyMemberId?(p.guardians||[]).find(g=>g.id===c.familyMemberId):p;const minor=minorAt(recipient?.dob,now);check(minor!==null,'Valid patient birth date required for recording consent');check(!minor||a.by==='guardian','Recording minors requires verified guardian consent in this preview');}
 // Only a fresh, explicit owner attestation can populate both patient-register scopes.
 if(a.registerAudio===true||a.registerAi===true){
  check(actorId===u.id&&!u.staffId&&!u.disabled&&!c.familyMemberId&&a.scope==='audio-recording-and-ai'&&a.decision==='granted'&&a.registerAudio===true&&a.registerAi===true,'Both separate register attestations by practice owner required');
  check(a.by==='patient'?minorAt(p.dob,now)===false:(p.guardians||[]).some(g=>g.id===a.guardianId&&!g.archived&&g.authority==='verified'&&minorAt(g.dob,now)===false),'Verified adult consent authority required');
  const evidence='Practitioner scoped attestation for consultation '+c.id;
  for(const purpose of recordingPurposes){
   consentAction(s,u,{action:'record',patientId:p.id,purpose,decision:'granted',authority:a.by==='guardian'?'authorised-representative':'patient',noticeVersion:'practice-scoped-v2',evidence,confirmed:true},now);
   Object.assign(s.patientConsents.at(-1),{consultationId:c.id,guardianId:a.by==='guardian'?a.guardianId:undefined});
  }
  audit(c,'Separate audio and AI register consent attested');
 }
 c.consents.push({attested:true,by:a.by,guardianId:a.by==='guardian'?a.guardianId:null,decision:a.decision,scope:a.scope,time:now,actor:actorId});audit(c,'Consent recorded');return;
 }
 if(a.type==='clinical.status'){
 const allowed={scheduled:['in-progress','cancelled'], 'in-progress':['completed','cancelled']};check(allowed[c.status]?.includes(a.status),'Invalid status transition');if(a.status==='completed')check(c.notes.some(n=>n.category==='assessment')&&c.notes.some(n=>n.category==='plan')&&a.attested===true,'Assessment, plan and practitioner attestation required');c.status=a.status;audit(c,a.status);return;
 }
 throw Error('Unknown clinical action');
}
