import {available} from './reservations.mjs';
const norm=v=>String(v??'').trim().toLowerCase();
export function pharmacyAgent(s,u,now=new Date().toISOString()){
 if(!u.verified||u.role!=='pharmacy')return null;
 const today=now.slice(0,10), cutoff=new Date(Date.parse(now)+30*86400000).toISOString().slice(0,10);
 const batches=(s.inventory||[]).filter(b=>b.owner===u.id);
 const expiry=batches.filter(b=>b.quantity>0&&b.expiry<=cutoff).map(b=>({id:b.id,medication:b.medication,batch:b.batch,expiry:b.expiry,quantity:b.quantity,expired:b.expiry<=today}));
 const matches=(s.requests||[]).flatMap(r=>{const outstanding=r.required-r.offers.filter(o=>o.status==='Accepted').reduce((n,o)=>n+o.qty,0);if(outstanding<=0)return [];const stock=batches.filter(b=>norm(b.medication)===norm(r.name)&&norm(b.strength)===norm(r.strength)&&b.expiry>today).reduce((n,b)=>n+Math.max(0,available(s,b)),0);return stock?[{id:r.id,kind:r.kind||'donation',medication:r.name,strength:r.strength,urgency:r.urgency,outstanding,available:stock}]:[]});
 return {expiry,matches,checkedAt:now};
}
