// Current balances for invoice cohorts, not historical as-of balances.
export function claimReport(invoices,{from='',to='',currency='',aid='',kind='summary',today=new Date().toISOString().slice(0,10)}={}){
 const rows=invoices.filter(x=>x.claim&&(!currency||(x.currency||'ZAR')===currency)&&(!aid||x.claim.medicalAidCode===aid)).map(x=>{
 const c=x.claim,date=(x.issuedAt||c.createdAt||'').slice(0,10),credits=(x.credits||[]).reduce((n,p)=>n+p.amountCents,0),paid=x.paidCents||0,receipts=(x.payments||[]).filter(p=>p.method==='Medical aid').reduce((n,p)=>n+p.amountCents,0),balance=x.amountCents-credits-paid;
 const age=date?Math.floor((Date.parse(today)-Date.parse(date))/86400000):NaN;
 return {id:x.id,date,aid:c.medicalAid||'Unknown',code:c.medicalAidCode||'',currency:x.currency||'ZAR',status:c.status,response:c.simulationResponse?.status||'',reason:c.simulationResponse?.reason||'',simulation:c.simulation?.reference||'',gross:x.amountCents,credits,paid,receipts,balance,age:Number.isFinite(age)&&age>=0?age:null};
 }).filter(r=>(!from||r.date>=from)&&(!to||r.date<=to));
 const filtered=rows.filter(r=>kind==='outstanding'||kind==='age'?r.balance>0&&r.status!=='not-required':kind==='deferred'?r.status==='deferred'||r.status==='ready':kind==='rejected'?r.response==='rejected':kind==='switching'?!!r.simulation:kind==='payments'?r.receipts>0:true);
 const groups=new Map();
 for(const r of filtered){const bucket=r.age===null?'Unknown':r.age<=30?'0–30':r.age<=60?'31–60':r.age<=90?'61–90':'91+';const label=kind==='age'?bucket:kind==='turnover'?`${r.code} ${r.aid}`:r.currency;const key=JSON.stringify([r.currency,label]);const g=groups.get(key)||{label,currency:r.currency,count:0,gross:0,credits:0,paid:0,receipts:0,balance:0};g.count++;for(const k of ['gross','credits','paid','receipts','balance'])g[k]+=r[k];groups.set(key,g);}
 return {rows:filtered,groups:[...groups.values()]};
}
export function reportCsv(headers,rows){const cell=v=>{let s=String(v??'');if(typeof v==='string'&&/^[\s]*[=+\-@\t\r\n]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};return [headers,...rows].map(r=>r.map(cell).join(',')).join('\r\n');}
