import {createHash,timingSafeEqual,randomUUID} from 'node:crypto';
import {isIP} from 'node:net';
import {resolve4} from 'node:dns/promises';
const sandboxHost='https://sandbox.payfast.co.za';
const liveHost='https://www.payfast.co.za';
export const liveEnabled=e=>e.LICENCE_GATEWAY_MODE==='payfast-live'&&e.PAYFAST_LIVE_ENABLED==='true'&&e.NODE_ENV==='production';
const check=(v,m)=>{if(!v)throw Error(m)};
export function config(e=process.env){const live=e.LICENCE_GATEWAY_MODE==='payfast-live';check(!live||liveEnabled(e),'Live gateway disabled');const prefix=live?'PAYFAST_LIVE_':'PAYFAST_';const url=new URL(e.APP_URL||e.RENDER_EXTERNAL_URL||'http://localhost');check(url.protocol==='https:'&&!url.username&&!url.password&&url.pathname==='/'&&!url.search&&!url.hash,'Public HTTPS APP_URL required');check(/^\d+$/.test(e[prefix+'MERCHANT_ID']||'')&&e[prefix+'MERCHANT_KEY']&&e[prefix+'PASSPHRASE'],'Merchant credentials required');return {base:url.origin,id:e[prefix+'MERCHANT_ID'],key:e[prefix+'MERCHANT_KEY'],pass:e[prefix+'PASSPHRASE'],mode:live?'payfast-live':'payfast-sandbox'}}
const enc=v=>encodeURIComponent(v).replace(/%20/g,'+').replace(/[!'()*~]/g,c=>'%'+c.charCodeAt(0).toString(16).toUpperCase());
export const params=p=>p.map(([k,v])=>`${enc(k)}=${enc(v)}`).join('&');
export const sign=(p,pass)=>createHash('md5').update(params(p)+'&passphrase='+enc(pass)).digest('hex');
export function checkout(s,u,a,c=config()){const mode=c.mode||'payfast-sandbox';const p=s.users.find(x=>x.id===u?.id);check(p?.verified&&!p.disabled&&['practice','pharmacy'].includes(p.role)&&!u.staffId,'Verified provider required');const i=(s.licenceFinance||[]).find(x=>x.id===a.invoiceId&&x.providerId===p.id&&x.type==='invoice');check(i?.currency==='ZAR','ZAR invoice required');const amount=i.grossCents-s.licenceFinance.filter(x=>x.invoiceId===i.id).reduce((n,x)=>n+x.grossCents,0);check(Number.isSafeInteger(amount)&&amount>=500,'Minimum amount R5');s.licenceGateway??=[];let x=s.licenceGateway.find(x=>x.mode===mode&&x.invoiceId===i.id&&x.providerId===p.id&&x.status==='pending');if(!x){x={reference:(mode==='payfast-live'?'PFLIVE-':'PFTEST-')+randomUUID(),providerId:p.id,invoiceId:i.id,amountCents:amount,currency:'ZAR',mode,merchantId:c.id,status:'pending',createdAt:new Date().toISOString()};s.licenceGateway.push(x)}check(!x.merchantId||x.merchantId===c.id,'Merchant changed; review existing checkout');check(x.amountCents===amount,'Invoice balance changed; retire the stale test checkout first');const fields=[['merchant_id',c.id],['merchant_key',c.key],['return_url',c.base+'/'],['cancel_url',c.base+'/'],['notify_url',c.base+'/api/payfast-itn'],['m_payment_id',x.reference],['amount',(amount/100).toFixed(2)],['item_name',mode==='payfast-live'?'NexHealth licence':'NexHealth licence sandbox']];fields.push(['signature',sign(fields,c.pass)]);return {url:(mode==='payfast-live'?liveHost:sandboxHost)+'/eng/process',fields:Object.fromEntries(fields)}}
export function parseITN(raw,c){const p=[...new URLSearchParams(raw)];check(p.length>1&&new Set(p.map(x=>x[0])).size===p.length&&p.at(-1)[0]==='signature','Invalid notification fields');const sig=p.pop()[1];check(/^[a-f0-9]{32}$/.test(sig)&&timingSafeEqual(Buffer.from(sig),Buffer.from(sign(p,c.pass))),'Invalid signature');const d=Object.fromEntries(p);check(d.merchant_id===c.id&&d.payment_status==='COMPLETE'&&/^\d+\.\d{2}$/.test(d.amount_gross||'')&&/^\d+$/.test(d.pf_payment_id||''),'Invalid payment data');return {p,d}}
// Trust forwarded addresses only from explicitly configured immediate proxy IPs.
export function callbackIP(peer,forwarded, trusted=''){
 const norm=v=>String(v||'').trim().replace(/^::ffff:/,'');
 const direct=norm(peer);check(isIP(direct),'Invalid peer address');
 const proxies=trusted.split(',').map(norm).filter(Boolean);
 check(proxies.every(v=>isIP(v)),'Invalid trusted proxy configuration');
 if(!proxies.includes(direct))return direct;
 check(typeof forwarded==='string'&&forwarded.length<=1024,'Missing forwarded address');
 const chain=forwarded.split(',').map(norm);check(chain.every(v=>isIP(v)),'Invalid forwarded address');
 while(chain.length&&proxies.includes(chain.at(-1)))chain.pop();
 check(chain.length,'Missing client address');return chain.at(-1);
}
export async function verifyITN(raw,ip,c=config()){const {p,d}=parseITN(raw,c);const host=c.mode==='payfast-live'?liveHost:sandboxHost;const domains=c.mode==='payfast-live'?['www.payfast.co.za','w1w.payfast.co.za','w2w.payfast.co.za']:['sandbox.payfast.co.za'];const ips=(await Promise.allSettled(domains.map(h=>resolve4(h)))).flatMap(r=>r.status==='fulfilled'?r.value:[]);check(ips.includes(ip.replace(/^::ffff:/,'')),'Invalid notification source');const r=await fetch(host+'/eng/query/validate',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:params(p),redirect:'error',signal:AbortSignal.timeout(10000)});check(r.ok&&(await r.text()).trim()==='VALID','PayFast validation failed');return d}
export function recordITN(s,d,mode='payfast-sandbox'){if(mode==='payfast-live')return recordLiveITN(s,d);check(mode==='payfast-sandbox','Invalid gateway mode');const x=(s.licenceGateway||[]).find(x=>x.reference===d.m_payment_id&&x.mode==='payfast-sandbox');check(x&&x.amountCents===Number(d.amount_gross.replace('.','')),'Payment reference or amount mismatch');check(!s.licenceGateway.some(y=>y!==x&&y.mode==='payfast-sandbox'&&y.payfastId===d.pf_payment_id),'Duplicate gateway transaction');if(x.status==='sandbox-verified'){check(x.payfastId===d.pf_payment_id,'Conflicting payment');return}check(['pending','sandbox-retired'].includes(x.status),'Invalid attempt state');const i=(s.licenceFinance||[]).find(y=>y.id===x.invoiceId&&y.providerId===x.providerId&&y.type==='invoice');const balance=i?i.grossCents-s.licenceFinance.filter(y=>y.invoiceId===i.id).reduce((n,y)=>n+y.grossCents,0):null;x.reviewRequired=x.status==='sandbox-retired'||balance!==x.amountCents||i?.currency!==x.currency;x.status='sandbox-verified';x.payfastId=d.pf_payment_id;x.completedAt=new Date().toISOString()}

export function retireCheckout(s,u,a){const p=s.users.find(x=>x.id===u?.id);check(p?.verified&&!p.disabled&&!u.staffId&&['practice','pharmacy'].includes(p.role),'Verified provider required');const x=(s.licenceGateway||[]).find(x=>x.reference===a.reference&&x.providerId===p.id&&x.mode==='payfast-sandbox');check(x?.status==='pending'&&a.confirmed===true,'Confirm pending test checkout retirement');x.status='sandbox-retired';x.retiredAt=new Date().toISOString();return x;}

// Called only after server-side verification, inside the state transaction.
export function recordLiveITN(s,d){
 const x=(s.licenceGateway||[]).find(x=>x.reference===d.m_payment_id&&x.mode==='payfast-live');
 check(x&&x.merchantId===d.merchant_id&&x.amountCents===Number(d.amount_gross.replace('.',''))&&d.payment_status==='COMPLETE'&&/^\d+$/.test(d.pf_payment_id),'Live payment mismatch');
 check(!s.licenceGateway.some(y=>y!==x&&y.mode==='payfast-live'&&y.payfastId===d.pf_payment_id),'Duplicate live gateway transaction');
 if(x.status==='live-verified'){check(x.payfastId===d.pf_payment_id,'Conflicting live payment');return x;}
 check(x.status==='pending','Invalid live attempt state');
 x.status='live-verified';x.payfastId=d.pf_payment_id;x.completedAt=new Date().toISOString();x.reviewRequired=true;return x;
}
