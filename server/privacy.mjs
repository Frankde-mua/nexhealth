import {randomUUID} from 'node:crypto';
const routes=new Set(['/api/state','/api/staff-records','/api/staff-clinical','/api/operations','/api/invoice-pdf','/api/receipt-pdf','/api/family-statement','/api/recording','/api/diagnostic','/api/scribe','/api/financial-report']);
export function auditAccess(s,u,path,method,now=new Date().toISOString()){
 if(!u||u.disabled||!routes.has(path))return;
 s.privacyAudit??=[];s.privacyAudit.push({id:randomUUID(),actor:u.id,organisation:u.organisationId||u.id,path,method,time:now});
}
export function privacyAction(s,u,a={action:'list'}){
 if(!u?.verified||u.disabled||!['practice','pharmacy','admin'].includes(u.role))throw Error('Verified owner required');
 if(a.action==='revokeSessions'){s.sessions=s.sessions.filter(x=>x.userId!==u.id);return {revoked:true};}
 if(a.action!=='list')throw Error('Unknown privacy action');
 return {events:(s.privacyAudit||[]).filter(x=>u.role==='admin'||x.organisation===u.id).slice(-200).reverse()};
}
export function sessionUser(s,session,now=Date.now()){
 if(!session||session.expires<=now)return undefined;
 const u=s.users.find(x=>x.id===session.userId&&!x.disabled);
 if(u?.role==='staff'&&!s.users.some(x=>x.id===u.organisationId&&x.verified&&!x.disabled&&['practice','pharmacy'].includes(x.role)))return undefined;
 return u;
}
