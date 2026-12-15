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
 const p=s.patients.find(p=>p.owner===u.id&&p.id===a.patientId&&!p.archived);if(!p||minorAt(p.dob,new Date(now).toISOString())!==false)throw Error('Remote consent currently supports adult primary patients only');
 const url=new URL(origin);if(url.protocol!=='https:'||url.username||url.password||url.pathname!=='/'||url.search||url.hash)throw Error('HTTPS APP_URL required');
 for(const r of rows)if(r.owner===u.id&&r.patientId===p.id&&r.status==='pending')r.status='cancelled';
 const token=randomBytes(32).toString('hex'),code=String(randomInt(10000000,100000000));const r={id:randomUUID(),owner:u.id,patientId:p.id,tokenHash:hash(token),codeHash:hash(token+code),attempts:0,status:'pending',createdAt:new Date(now).toISOString(),expires:now+86400000,noticeVersion:'remote-audio-v1',notice};rows.push(r);return {link:url.origin+'/#consent='+token,code,requests:visible()};
}
export function submitRemote(s,a,now=Date.now()){
 const fail={ok:false,error:'Invalid, expired or unavailable consent request'};
 if(typeof a.token!=='string'||! /^[a-f0-9]{64}$/.test(a.token)||typeof a.code!=='string'||! /^\d{8}$/.test(a.code))return fail;
 const r=(s.remoteConsents||[]).find(r=>r.tokenHash===hash(a.token));if(!r||r.status!=='pending'||r.expires<=now||r.attempts>=5)return fail;
 if(!timingSafeEqual(Buffer.from(r.codeHash,'hex'),Buffer.from(hash(a.token+a.code),'hex'))){r.attempts++;if(r.attempts>=5)r.status='locked';return fail;}
 const u=s.users.find(u=>u.id===r.owner),p=s.patients.find(p=>p.id===r.patientId&&p.owner===r.owner&&!p.archived);if(!owner(u)||!p||minorAt(p.dob,new Date(now).toISOString())!==false)return fail;
 if(a.confirmed!==true||!['granted','declined'].includes(a.decision))return fail;
 // A later register decision supersedes any outstanding invitation.
 if((s.patientConsents||[]).some(c=>c.owner===r.owner&&c.patientId===r.patientId&&c.purpose==='audio-recording'&&c.time>=r.createdAt)){r.status='cancelled';return fail;}
 consentAction(s,u,{action:'record',patientId:p.id,purpose:'audio-recording',decision:a.decision,authority:'patient',noticeVersion:r.noticeVersion,evidence:'Remote request '+r.id,confirmed:true});
 const event=s.patientConsents.at(-1);event.actor='remote-patient';event.requestId=r.id;r.status=a.decision;r.respondedAt=new Date(now).toISOString();return {ok:true};
}
