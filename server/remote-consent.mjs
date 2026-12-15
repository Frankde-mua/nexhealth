import {randomBytes,randomInt,createHash,timingSafeEqual,randomUUID} from 'node:crypto';
import {consentAction} from './consent.mjs';
import {minorAt} from './safety.mjs';
const hash=x=>createHash('sha256').update(x).digest('hex');
export const notice='Your practice requests permission to record consultation audio for clinical documentation. Recording is optional. You may decline or ask the practice to withdraw permission without losing care. Audio may be processed by an external AI service only with separate consent. Ask your practice about storage, retention, access and privacy before agreeing.';
const owner=u=>u?.verified&&!u.disabled&&u.role==='practice'&&!u.staffId;
export function remoteAction(s,u,a,origin,now=Date.now()){
 if(!owner(u))throw Error('Practice owner required');const rows=s.remoteConsents??=[];
 const visible=()=>rows.filter(r=>r.owner===u.id).map(({tokenHash,codeHash,...r})=>({...r,status:r.status==='pending'&&r.expires<=now?'expired':r.status})).reverse();
 if(a.action==='list')return {requests:visible()};
 if(a.action==='cancel'){const r=rows.find(r=>r.owner===u.id&&r.id===a.id&&r.status==='pending');if(!r)throw Error('Pending request required');r.status='cancelled';return {requests:visible()};}
 if(a.action!=='create'||a.confirmed!==true)throw Error('Verify patient identity and contact first');
 const p=s.patients.find(p=>p.owner===u.id&&p.id===a.patientId&&!p.archived);if(!p)throw Error('Active patient required');const minor=minorAt(p.dob,new Date(now).toISOString());const guardian=a.guardianId&&(p.guardians||[]).find(g=>g.id===a.guardianId&&g.authority==='verified'&&!g.archived&&minorAt(g.dob,new Date(now).toISOString())===false);if(minor===null||(minor&&!guardian)||(a.guardianId&&!guardian))throw Error('Verified adult representative required');if(a.consultationId&&!(s.consultations||[]).some(c=>c.id===a.consultationId&&c.owner===u.id&&c.patientId===p.id&&!c.familyMemberId))throw Error('Invalid consultation');
 const url=new URL(origin);if(url.protocol!=='https:'||url.username||url.password||url.pathname!=='/'||url.search||url.hash)throw Error('HTTPS APP_URL required');
 for(const r of rows)if(r.owner===u.id&&r.patientId===p.id&&r.status==='pending')r.status='cancelled';
 const token=randomBytes(32).toString('hex'),code=String(randomInt(10000000,100000000));const r={id:randomUUID(),owner:u.id,patientId:p.id,guardianId:guardian?.id,consultationId:a.consultationId||undefined,tokenHash:hash(token),codeHash:hash(token+code),attempts:0,status:'pending',createdAt:new Date(now).toISOString(),expires:now+86400000,noticeVersion:'remote-audio-v1',notice};rows.push(r);return {link:url.origin+'/#consent='+token,code,requests:visible()};
}
export function submitRemote(s,a,now=Date.now()){
 const fail={ok:false,error:'Invalid, expired or unavailable consent request'};
 if(typeof a.token!=='string'||! /^[a-f0-9]{64}$/.test(a.token)||typeof a.code!=='string'||! /^\d{8}$/.test(a.code))return fail;
 const r=(s.remoteConsents||[]).find(r=>r.tokenHash===hash(a.token));if(!r||r.status!=='pending'||r.expires<=now||r.attempts>=5)return fail;
 if(!timingSafeEqual(Buffer.from(r.codeHash,'hex'),Buffer.from(hash(a.token+a.code),'hex'))){r.attempts++;if(r.attempts>=5)r.status='locked';return fail;}
 const u=s.users.find(u=>u.id===r.owner),p=s.patients.find(p=>p.id===r.patientId&&p.owner===r.owner&&!p.archived);if(!owner(u)||!p)return fail;const guardian=r.guardianId&&(p.guardians||[]).find(g=>g.id===r.guardianId&&g.authority==='verified'&&!g.archived&&minorAt(g.dob,new Date(now).toISOString())===false);if(r.guardianId?!guardian:minorAt(p.dob,new Date(now).toISOString())!==false)return fail;
 if(a.confirmed!==true||!['granted','declined'].includes(a.decision))return fail;
 // A later register decision supersedes any outstanding invitation.
 if((s.patientConsents||[]).some(c=>c.owner===r.owner&&c.patientId===r.patientId&&c.purpose==='audio-recording'&&c.time>=r.createdAt)){r.status='cancelled';return fail;}
 consentAction(s,u,{action:'record',patientId:p.id,purpose:'audio-recording',decision:a.decision,authority:guardian?'authorised-representative':'patient',noticeVersion:r.noticeVersion,evidence:'Remote request '+r.id,confirmed:true});
 const event=s.patientConsents.at(-1);event.actor='remote-patient';event.requestId=r.id;event.guardianId=r.guardianId;event.consultationId=r.consultationId;r.status=a.decision;r.respondedAt=new Date(now).toISOString();return {ok:true};
}
export function evidenceData(s,u,id){
 if(!owner(u))throw Error('Practice owner required');
 const r=(s.remoteConsents||[]).find(x=>x.id===id&&x.owner===u.id&&['granted','declined'].includes(x.status));if(!r)throw Error('Completed request required');
 const e=(s.patientConsents||[]).find(x=>x.requestId===r.id&&x.owner===u.id);if(!e)throw Error('Evidence unavailable');
 const p=s.patients.find(x=>x.id===r.patientId&&x.owner===u.id);if(!p)throw Error('Patient unavailable');
 return {title:'Recording consent evidence',subtitle:r.id,details:[`Practice: ${u.name||u.id}`,`Patient: ${p.name} ${p.profile?.surname||''}`,`Account: ${p.accountNumber||p.id}`,`Consultation: ${r.consultationId||'Not specified'}`,`Representative ID: ${r.guardianId||'Not applicable'}`,`Notice version: ${r.noticeVersion}`,`Response: ${r.respondedAt}`,r.notice||notice],rows:[['Field','Value'],['Decision',e.decision],['Authority',e.authority],['Verification','Separate code and self-attestation']]};
}
