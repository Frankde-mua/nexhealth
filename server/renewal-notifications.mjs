import {randomUUID} from 'node:crypto';
const provider=p=>p&&['practice','pharmacy'].includes(p.role)&&p.verified&&!p.disabled;
const days=(a,b)=>Math.round((Date.parse(a)-Date.parse(b))/86400000);
export function runRenewalNotifications(s,today=new Date().toISOString().slice(0,10)){
 const rows=s.renewalNotifications??=[];const keys=new Set(rows.map(r=>r.key));
 function add(p,kind,target,date,stage){const key=JSON.stringify([p.id,kind,target,date,stage]);if(keys.has(key))return;keys.add(key);rows.push({id:randomUUID(),key,providerId:p.id,kind,target,date,stage,createdAt:new Date().toISOString(),readBy:[]});}
 for(const p of s.users.filter(provider)){
 const l=p.licence;if(l?.expires&&l.status==='active'){const n=days(l.expires,today);if(Number.isFinite(n)&&n<=30)add(p,'renewal',l.number,l.expires,n<0?'expired':n===0?'due today':n<=7?'7 days or less':n<=14?'14 days or less':'30 days or less');}
 for(const i of (s.licenceFinance||[]).filter(x=>x.providerId===p.id&&x.type==='invoice'&&x.dueDate)){
 const balance=i.grossCents-(s.licenceFinance||[]).filter(x=>x.invoiceId===i.id&&x.providerId===p.id&&['payment','credit'].includes(x.type)).reduce((n,x)=>n+x.grossCents,0);const n=days(i.dueDate,today);if(balance>0&&Number.isFinite(n)&&n<=7)add(p,'payment',i.number,i.dueDate,n<0?'overdue':n===0?'due today':'7 days or less');}
 }
}
export function renewalView(s,u){const admin=u?.role==='admin'&&u.verified&&!u.disabled;if(!admin&&!provider(u))throw Error('Access denied');return (s.renewalNotifications||[]).filter(r=>admin||r.providerId===u.id).slice().reverse().map(({key,readBy,...r})=>({...r,read:readBy.includes(u.id),...(admin?{providerName:s.users.find(p=>p.id===r.providerId)?.name||'Unknown provider'}:{})}));}
export function renewalRead(s,u,id){const visible=renewalView(s,u);if(!visible.some(r=>r.id===id))throw Error('Unknown notification');const r=s.renewalNotifications.find(r=>r.id===id);if(!r.readBy.includes(u.id))r.readBy.push(u.id);return renewalView(s,u);}
