import {randomUUID} from 'node:crypto';
import {settings as regionalSettings} from './regional.mjs';
// VAT management. Rates are stored as integer basis points (15% = 1500; 15.25% = 1525) to avoid floating point drift.
const check=(v,m)=>{if(!v)throw Error(m)};
export const methods=['inclusive','exclusive'];
export const defaults=Object.freeze({registered:false,vatNumber:'',vatBps:1500,method:'inclusive'});
const auth=u=>check(u?.verified&&['practice','pharmacy'].includes(u.role),'Verified provider required');
// Current settings for one provider. Providers that never configured VAT get the South African default rate, unregistered.
export const taxSettings=(s,id)=>{const x=(s.tax_settings||[]).find(x=>x.owner===id);const r=regionalSettings(s,id);if(!x)return {registered:!!r.vatNumber?.trim(),vatNumber:r.vatNumber||'',vatBps:Math.round((r.vatRate??15)*100),method:r.vatMode??'inclusive'};return {registered:x?.registered??defaults.registered,vatNumber:x?.vatNumber??defaults.vatNumber,vatBps:x?.vatBps??defaults.vatBps,method:x?.method??defaults.method}};
// Split an invoice base amount into net / VAT / gross. Returns null when the provider is not VAT registered.
// inclusive: the amount already contains VAT (gross = base). exclusive: VAT is added on top (net = base).
export function computeTax(t,baseCents){
 if(!t?.registered)return null;
 check(Number.isSafeInteger(baseCents)&&baseCents>=0,'Invalid amount');
 const vatCents=t.method==='inclusive'?Math.round(baseCents*t.vatBps/(10000+t.vatBps)):Math.round(baseCents*t.vatBps/10000);
 const netCents=t.method==='inclusive'?baseCents-vatCents:baseCents;
 return {registered:true,vatNumber:t.vatNumber,vatBps:t.vatBps,method:t.method,netCents,vatCents,grossCents:netCents+vatCents};
}
// Snapshot stored on the invoice at creation, so later setting changes never alter historical documents.
export const invoiceTax=(s,u,baseCents)=>computeTax(taxSettings(s,u.id),baseCents);
export function taxView(s,u){auth(u);return {currency:regionalSettings(s,u.id).currency,settings:taxSettings(s,u.id),audit:(s.tax_audit||[]).filter(x=>x.owner===u.id).slice(-25).reverse()}}
const parseRate=p=>{const n=typeof p==='string'&&p.trim()!==''?Number(p):p;check(typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=100,'VAT percentage must be between 0 and 100');const bps=Math.round(n*100);check(Math.abs(n*100-bps)<1e-6,'VAT percentage supports at most two decimal places');return bps};
export function taxAction(s,u,a,now=new Date().toISOString()){
 auth(u);check(a?.type==='settings','Unknown action');
 // Each provider account is its own organisation: its verified account holder is the authorised administrator.
 check(typeof a.registered==='boolean','VAT registered must be yes or no');
 const vatNumber=typeof a.vatNumber==='string'?a.vatNumber.trim():'';
 check(vatNumber===''||(vatNumber.length<=30&&/^[A-Za-z0-9][A-Za-z0-9 \-\/]*$/.test(vatNumber)),'Invalid VAT registration number');
 check(!a.registered||vatNumber,'VAT registration number required when VAT registered');
 check(methods.includes(a.method),'Invalid pricing method');
 const next={registered:a.registered,vatNumber,vatBps:parseRate(a.vatPercent),method:a.method};
 const before=taxSettings(s,u.id);const changes=Object.keys(next).filter(k=>next[k]!==before[k]);
 if(!changes.length)return;
 s.tax_settings??=[];s.tax_audit??=[];s.events??=[];
 s.tax_settings=s.tax_settings.filter(x=>x.owner!==u.id);
 s.tax_settings.push({id:u.id,owner:u.id,...next,updated:now,updatedBy:u.id});
 const region=regionalSettings(s,u.id);s.organisation_settings??=[];s.organisation_settings=s.organisation_settings.filter(x=>x.owner!==u.id);s.organisation_settings.push({...region,id:u.id,owner:u.id,vatRate:next.vatBps/100,vatMode:next.method,vatNumber:next.registered?next.vatNumber:"",updated:now});
 s.tax_audit.push({id:randomUUID(),owner:u.id,actor:u.id,actorName:u.name||'',time:now,changes,before,after:next});
 s.events.push({actor:u.id,time:now,message:`VAT settings changed (${changes.join(', ')})`});
}
