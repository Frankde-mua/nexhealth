import {familyStatement} from './family-statements.mjs';
import {reconcile} from './reconciliation.mjs';
export function financialReport(s,u,q){
 if(!u?.verified||!['practice','pharmacy'].includes(u.role))throw Error('Verified provider required');
 const kind=q.get('kind')||'daybook',from=q.get('from')||'',to=q.get('to')||'';
 for(const d of [from,to])if(d&&(!/^\d{4}-\d{2}-\d{2}$/.test(d)||!Number.isFinite(Date.parse(d))))throw Error('Invalid date');
 if(from&&to&&from>to)throw Error('Invalid date range');
 const within=t=>t&&Number.isFinite(Date.parse(t))&&(!from||t.slice(0,10)>=from)&&(!to||t.slice(0,10)<=to);
 if(kind==='reconciliation'){const r=reconcile(s,u);return {title:'Financial reconciliation (all history)',columns:['Invoice','Issue'],rows:r.issues.map(x=>[x.invoiceId,x.code]),warnings:[]};}
 if(kind==='statement'){
 const r=familyStatement(s,u,q.get('id'));const rows=[];for(const g of r.groups){let opening=0;for(const x of g.rows)if(from&&x.time&&x.time.slice(0,10)<from)opening+=x.amount;let running=opening;rows.push([g.currency,'','Opening balance','','','',opening/100]);for(const x of g.rows){if((from||to)&&!within(x.time))continue;running+=x.amount;rows.push([g.currency,x.time||'Undated',x.kind,x.reference,x.code+' '+x.name,x.amount/100,running/100]);}rows.push([g.currency,'','Closing balance','','','',running/100]);}return {title:'Family statement '+r.accountNumber,columns:['Currency','Date','Type','Reference','Member','Amount','Balance'],rows,warnings:r.warnings};}
 if(kind==='outstanding'){
 const rows=[],warnings=[];if(from||to)throw Error('Outstanding report is a current snapshot; clear date filters');
 for(const x of (s[u.role==='practice'?'invoices':'pharmacy_sales']||[]).filter(x=>x.owner===u.id)){
 const amounts=[x.amountCents,x.paidCents??0,...(x.credits||[]).map(c=>c.amountCents)];if(amounts.some(n=>!Number.isSafeInteger(n)||n<0)){warnings.push('Invalid amounts '+x.id);continue;}
 const due=amounts[0]-amounts.slice(1).reduce((a,b)=>a+b,0);if(due!==0)rows.push([x.currency||'ZAR',x.id,x.accountNumber||'',x.memberCode||'',x.patientName||x.customerName||'',x.issuedAt||'',due/100,due<0?'Refund due':'Outstanding']);
 }return {title:'Current outstanding and refund balances',columns:['Currency','Invoice','Account','Member','Name','Issued','Balance','Status'],rows,warnings};}
 if(!['daybook','invoices','payments','credits','refunds','daily','monthly','annual','vat'].includes(kind))throw Error('Unknown report');
 const rows=[],warnings=[],totals=new Map();for(const x of (s[u.role==='practice'?'invoices':'pharmacy_sales']||[]).filter(x=>x.owner===u.id)){
 const add=(type,a,sign)=>{const t=a.time||a.issuedAt||'';if(!within(t)){if(!t)warnings.push('Undated '+type+' '+x.id+' excluded');return;}if(!Number.isSafeInteger(a.amountCents)){warnings.push('Invalid amount '+x.id);return;}const currency=x.currency||'ZAR',net=Number.isSafeInteger(a.netCents)&&Number.isSafeInteger(a.vatCents)&&a.netCents+a.vatCents===a.amountCents?a.netCents:null;const vat=net===null?null:a.vatCents; if(['daily','monthly','annual','vat'].includes(kind)){if(!['Invoice','Credit note'].includes(type))return;const period=t.slice(0,kind==='daily'?10:kind==='annual'?4:7),key=currency+'|'+period,g=totals.get(key)||[currency,period,0,0,0,0];g[2]+=sign*a.amountCents;if(net===null){g[5]++;warnings.push('Unknown VAT '+x.id);}else{g[3]+=sign*net;g[4]+=sign*vat;}totals.set(key,g);return;}if(kind!=='daybook'&&({invoices:'Invoice',payments:'Payment',credits:'Credit note',refunds:'Refund'})[kind]!==type)return;rows.push([currency,t,type,a.reference||x.id,x.accountNumber||'',x.memberCode||'00',x.patientName||x.customerName||'',sign*a.amountCents/100,net===null?'':sign*net/100,vat===null?'':sign*vat/100]);};
 add('Invoice',x,1);for(const a of x.payments||[])add('Payment',a,-1);for(const a of x.credits||[])add('Credit note',a,-1);for(const a of x.refunds||[])add('Refund',a,1);
 }
 if(['daily','monthly','annual','vat'].includes(kind))return {title:kind==='vat'?'Output VAT only (not VAT return)':kind+' turnover',columns:['Currency','Period','Gross','Known net','Known output VAT','Unknown VAT entries'],rows:[...totals.values()].map(g=>[g[0],g[1],g[2]/100,g[3]/100,g[4]/100,g[5]]),warnings};
 return {title:kind,columns:['Currency','Date','Type','Reference','Account','Member','Name','Amount','Net','VAT'],rows:rows.sort((a,b)=>a[1].localeCompare(b[1])),warnings};
}
export function csvReport(r){const cell=v=>'"'+String(typeof v==='string'&&/^[\s]*[=+\-@\t\r]/.test(v)?"'"+v:v??'').replaceAll('"','""')+'"';return [r.columns,...r.rows,...r.warnings.map(w=>['WARNING: '+w])].map(row=>row.map(cell).join(',')).join('\r\n');}
export async function pdfReport(r,practice){const {default:PDFDocument}=await import('pdfkit');const d=new PDFDocument({size:'A4',margin:40});const chunks=[];const done=new Promise((resolve,reject)=>{d.on('data',c=>chunks.push(c));d.on('end',()=>resolve(Buffer.concat(chunks)));d.on('error',reject)});d.fontSize(20).fillColor('#087f75').text('NexHealth');d.fontSize(12).fillColor('#222222').text(practice||'Practice').text(r.title);d.moveDown();for(const w of r.warnings)d.fontSize(9).text('Warning: '+w);for(const row of r.rows){d.moveDown(.5);d.fontSize(9).text(row.map((v,i)=>`${r.columns[i]}: ${v??''}`).join(' | '));}if(!r.rows.length)d.text('No records');d.end();return done;}
