// Read-only historical ledger. Undated or unreconciled entries prevent a clean close.
export function monthEnd(s,u,kind,from,to){
 if(!to|| (kind==='control'&&!from))throw Error('Select reporting dates');
 const groups=new Map(), rows=[], warnings=[];
 for(const x of (s[u.role==='practice'?'invoices':'pharmacy_sales']||[]).filter(x=>x.owner===u.id)){
 const currency=x.currency||'ZAR',g=groups.get(currency)||{opening:0,invoice:0,payment:0,credit:0,refund:0,closing:0};groups.set(currency,g);
 let due=0;const entries=[['invoice',x.amountCents,x.issuedAt],...(x.payments||[]).map(a=>['payment',-a.amountCents,a.time]),...(x.credits||[]).map(a=>['credit',-a.amountCents,a.time]),...(x.refunds||[]).map(a=>['refund',a.amountCents,a.time])];
 const paid=(x.payments||[]).reduce((n,a)=>n+a.amountCents,0)-(x.refunds||[]).reduce((n,a)=>n+a.amountCents,0);
 if(paid!==(x.paidCents||0))warnings.push('Unreconciled historical payments: '+x.id);
 for(const [type,n,t] of entries){if(!Number.isSafeInteger(n)||!t||!Number.isFinite(Date.parse(t))){warnings.push('Invalid or undated transaction: '+x.id);continue;}const day=t.slice(0,10);if(day>to)continue;due+=n;if(from&&day<from)g.opening+=n;else g[type]+=n;}
 g.closing+=due;if(!due)continue;
 const date=x.dueDate||x.issuedAt; if(!x.dueDate)warnings.push('Invoice date used for ageing: '+x.id);
 const age=Math.floor((Date.parse(to)-Date.parse(date?.slice(0,10)))/86400000);const buckets=[0,0,0,0,0,0,0,0,0];const index=due<0?7:!Number.isFinite(age)?8:age<=0?0:age<=30?1:age<=60?2:age<=90?3:age<=120?4:age<=150?5:6;buckets[index]=due/100;
 rows.push([currency,x.accountNumber||'',x.memberCode||'',x.patientName||x.customerName||'',x.id,...buckets,due/100]);
 }
 if(kind==='age')return {title:'Debtors age analysis as at '+to,columns:['Currency','Account','Member','Name','Invoice','Current','1–30','31–60','61–90','91–120','121–150','151+','Credit','Unknown age','Total'],rows,warnings};
 return {title:'Debtors control total '+from+' to '+to,columns:['Currency','Opening','Invoices','Payments','Credit notes','Refunds','Closing','Age total','Difference'],rows:[...groups].map(([c,g])=>{const age=rows.filter(r=>r[0]===c).reduce((n,r)=>n+Math.round(r.at(-1)*100),0);return [c,...[g.opening,g.invoice,g.payment,g.credit,g.refund,g.closing,age,g.closing-age].map(n=>n/100)]}),warnings};
}
