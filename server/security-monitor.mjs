import {randomUUID} from 'node:crypto';
export function securityEvent(s,kind,now=new Date().toISOString()){
 if(!['login-failed','login-throttled'].includes(kind))throw Error('Unknown security event');
 const rows=s.securityEvents??=[];rows.push({id:randomUUID(),kind,time:now});if(rows.length>5000)rows.splice(0,rows.length-5000);
}
export function securityView(s,u){if(!u?.verified||u.disabled||u.role!=='admin'||u.staffId)throw Error('Administrator required');return (s.securityEvents||[]).slice(-200).reverse()}
