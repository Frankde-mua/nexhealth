export function familyStatement(s,u,id){
 if(!u?.verified||u.role!=='practice')throw Error('Verified practice required');
 const p=(s.patients||[]).find(x=>x.owner===u.id&&x.id===id);if(!p)throw Error('Patient not found');
 const members=new Map([['',{id:'',name:[p.name,p.profile?.surname].filter(Boolean).join(' '),code:'00'}],...(p.guardians||[]).map(g=>[g.id,{id:g.id,name:[g.name,g.profile?.surname].filter(Boolean).join(' '),code:g.memberCode}])]);
 const groups=new Map();const warnings=[];
 for(const x of (s.invoices||[]).filter(x=>x.owner===u.id&&x.patientId===id)){
 const currency=x.currency||'ZAR';if(!groups.has(currency))groups.set(currency,{currency,rows:[],members:[],balance:0});const g=groups.get(currency);const mid=x.familyMemberId||'';const m=members.get(mid)||{id:mid,name:x.patientName||'Historical member',code:x.memberCode||'?'};
 const add=(kind,amount,time,reference)=>{if(!Number.isSafeInteger(amount))throw Error('Invalid stored transaction amount');g.rows.push({kind,amount,time:time||'',reference:reference||x.id,invoiceId:x.id,memberId:mid,name:x.patientName||m.name,code:x.memberCode||m.code});};
 add('Invoice',x.amountCents,x.issuedAt,x.id);for(const a of x.payments||[])add('Payment',-a.amountCents,a.time,a.reference);for(const a of x.credits||[])add('Credit note',-a.amountCents,a.time,a.reference);for(const a of x.refunds||[])add('Refund',a.amountCents,a.time,a.reference);
 const recorded=(x.payments||[]).reduce((n,a)=>n+a.amountCents,0)-(x.refunds||[]).reduce((n,a)=>n+a.amountCents,0);const diff=(x.paidCents||0)-recorded;if(diff){add('Historical payment reconciliation',-diff,'',x.id);warnings.push('Invoice '+x.id+' has a payment balance without matching dated entries.');}
 }
 for(const g of groups.values()){g.rows.sort((a,b)=>a.time.localeCompare(b.time));const totals=new Map([...members].map(([id,m])=>[id,{...m,balance:0}]));for(const r of g.rows){if(!totals.has(r.memberId))totals.set(r.memberId,{id:r.memberId,name:r.name,code:r.code,balance:0});totals.get(r.memberId).balance+=r.amount;g.balance+=r.amount;r.runningBalance=g.balance;}g.members=[...totals.values()];}
 return {accountNumber:p.accountNumber,patientId:id,groups:[...groups.values()],warnings};
}
