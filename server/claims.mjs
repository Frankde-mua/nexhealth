import {aidRows} from './medical-aids.mjs';
export function claimSnapshot(recipient,s,u,now){
 const p=recipient.profile||{};
 if(p.patientType!=='Medical Aid'&&!(p.patientType!=='Private'&&p.medicalAidCode))return null;
 const edi=s.ediSettings?.[u.id]||{};const aid=aidRows(s,u).find(a=>a.code===p.medicalAidCode&&a.active);
 return {patient:{name:recipient.name,surname:p.surname,dob:recipient.dob,gender:p.gender,id:p.identityNumber,mainId:p.mainMemberId,mainName:p.mainMemberName,mainSurname:p.mainMemberSurname},provider:{number:edi.practiceNumber||s.practiceProfiles?.[u.id]?.practiceNumber,name:u.name},destination:aid?.switchon||'',status:'deferred',medicalAidCode:p.medicalAidCode||'',medicalAid:p.medicalAid||'',membershipNumber:p.membershipNumber||'',dependantCode:p.dependantCode||'',plan:p.medicalAidPlan||'',method:s.ediSettings?.[u.id]?.method||'None',createdAt:now,history:[]};
}
export function claimDecision(invoice,decision,actor,now){
 const c=invoice.claim;
 if(!c||!['deferred','ready','not-required'].includes(c.status)||!['deferred','ready','not-required'].includes(decision))throw Error('Invalid claim decision');
 if(decision==='ready'&&(!c.medicalAidCode||!c.membershipNumber||!c.dependantCode||c.method==='None'))throw Error('Medical aid code, membership number, dependant code and EDI method required');
 c.status=decision;c.history.push({actor,time:now,decision});
}
