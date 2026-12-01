// Request history is derived from durable requests; read receipts are tenant-owned.
export function pharmacyNotifications(s,u){
 if(!u?.verified||u.role!=='pharmacy')throw Error('Verified pharmacy required');
 const receipts=new Map((s.notifications||[]).filter(n=>n.owner===u.id&&n.type==='pharmacy-request-read').map(n=>[n.requestId,n.time]));
 return s.requests.filter(r=>!u.verifiedAt||r.created>=u.verifiedAt).map(r=>({id:r.id,kind:r.kind==='purchase'?'purchase':'donation',name:r.name,quantity:r.required,urgency:r.urgency,time:r.created,read:receipts.has(r.id),available:r.offers.some(o=>o.provider===u.id)||r.offers.filter(o=>o.status==='Accepted').reduce((n,o)=>n+o.qty,0)<r.required})).sort((a,b)=>b.time.localeCompare(a.time)||a.id.localeCompare(b.id));
}
export function markPharmacyNotifications(s,u,a){
 const rows=pharmacyNotifications(s,u);if(!['read','read-all'].includes(a.action))throw Error('Invalid notification action');
 const selected=a.action==='read-all'?rows.filter(r=>!a.kind||r.kind===a.kind):rows.filter(r=>r.id===a.id);if(a.action==='read'&&!selected.length)throw Error('Unknown notification');
 s.notifications??=[];for(const r of selected)if(!r.read)s.notifications.push({id:`pharmacy-read:${u.id}:${r.id}`,owner:u.id,type:'pharmacy-request-read',requestId:r.id,time:new Date().toISOString()});return pharmacyNotifications(s,u);
}
