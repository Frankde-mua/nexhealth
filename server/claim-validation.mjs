import {createHash} from 'node:crypto';
const validText=v=>typeof v==='string'&&v.trim().length>0&&!/[|\x00-\x1f\x7f]/.test(v);
const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
export function validateClaim(x,now){
 const errors=[],c=x.claim||{},p=c.patient||{},provider=c.provider||{};
 const need=(v,label)=>{if(!validText(v))errors.push(label+' missing or invalid')};
 if(!['deferred','ready'].includes(c.status))errors.push('Claim not eligible');
 if(c.method!=='SwitchOn')errors.push('Experimental Claim64 export supports SwitchOn only');
 for(const [v,label] of [[c.membershipNumber,'Membership number'],[c.dependantCode,'Dependant code'],[c.medicalAid,'Medical aid'],[c.destination,'Routing destination'],[provider.number,'Provider number'],[provider.name,'Provider name'],[p.name,'Patient name'],[p.surname,'Patient surname'],[x.accountNumber,'Account number']])need(v,label);
 const today=now.slice(0,10);if(!date(p.dob)||p.dob>today)errors.push('Invalid patient birth date');
 if(x.currency!=='ZAR'||!Number.isSafeInteger(x.amountCents)||x.amountCents<=0)errors.push('Positive ZAR invoice required');
 if(x.status==='credited'||(x.credits||[]).length)errors.push('Credited invoice requires manual claim reconciliation');
 if(!Array.isArray(x.lines)||!x.lines.length||x.lines.length>50)errors.push('1–50 treatment lines required');
 else {let total=0;for(const [i,l] of x.lines.entries()){need(l.tariffCode,`Line ${i+1} tariff`);need(l.icdCode,`Line ${i+1} ICD-10`);if(!date(l.date)||l.date>today||(date(p.dob)&&l.date<p.dob))errors.push(`Line ${i+1} invalid service date`);if(!Number.isSafeInteger(l.amountCents)||l.amountCents<0)errors.push(`Line ${i+1} invalid amount`);else total+=l.amountCents;}
 if(total!==x.amountCents)errors.push('Treatment totals differ from invoice total; VAT-exclusive allocation requires review');}
 return errors;
}
export function draftHash(content){return createHash('sha256').update(content).digest('hex')}
export function existingDraft(x){if(x.claim?.status!=='generated')return false;const f=x.claim.file;if(!f||!validText(f.filename)||typeof f.content!=='string'||!f.content.length||(f.sha256&&f.sha256!==draftHash(f.content)))throw Error('Existing claim draft missing or corrupt; manual review required');return true;}
