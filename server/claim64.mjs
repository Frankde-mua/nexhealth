import {validateClaim} from './claim-validation.mjs';
// Experimental sample-derived export. Never transmit as a certified claim.
const field=v=>{const t=String(v??'');if(/[|\r\n\x00-\x1f]/.test(t))throw Error('Invalid claim field');return t};
const record=(type,n,values)=>{const a=Array(n).fill('');a[0]=type;for(const [i,v] of Object.entries(values))a[Number(i)]=field(v);return a.join('|')+'|'};
export function claim64(invoice,now){
 const errors=validateClaim(invoice,now);if(errors.length)throw Error(errors.join('; '));
 const c=invoice.claim;if(!c||!['ready','deferred'].includes(c.status))throw Error('Claim not eligible');
 if(c.method!=='SwitchOn')throw Error('Experimental Claim64 export supports SwitchOn only');
 const p=c.patient||{};const provider=c.provider||{};
 if(![c.membershipNumber,c.dependantCode,c.medicalAid,c.destination,provider.number,provider.name,p.name,p.surname,p.dob].every(Boolean))throw Error('Missing claim identity or routing details; review patient and EDI settings');
 if(invoice.currency!=='ZAR'||!Number.isSafeInteger(invoice.amountCents)||invoice.amountCents<=0||!invoice.lines?.length||invoice.lines.some(l=>!l.tariffCode||!l.icdCode||!l.date||!Number.isSafeInteger(l.amountCents)))throw Error('ZAR invoice with coded treatment lines required');
 const date=v=>{if(!/^\d{4}-\d{2}-\d{2}/.test(v))throw Error('Invalid claim date');return v.slice(0,10).replaceAll('-','')};
 const total=invoice.amountCents;
 const out=[record('H',5,{1:64,3:'NEXHEALTH-DRAFT'}),record('S',6,{1:now.slice(0,16).replace(/\D/g,''),2:provider.number,3:provider.name}),record('M',21,{1:p.mainId,4:p.mainSurname,5:p.mainName,6:c.membershipNumber,8:invoice.accountNumber,14:c.medicalAid,15:c.destination}),record('P',24,{1:c.dependantCode,2:p.surname,3:p.name,5:date(p.dob),6:p.gender,8:p.id,18:invoice.accountNumber,23:64})];
 invoice.lines.forEach((l,i)=>{out.push(record('T',29,{1:i+1,2:date(l.date)+'0000',3:date(l.date)+'0000',5:l.tariffCode,9:l.amountCents,14:l.description}),record('DR',9,{1:provider.number,2:provider.name}),record('D',6,{1:String(i+1).padStart(2,'0'),2:'01',3:l.icdCode,4:l.diagnosis,5:'01'}))});
 out.push(record('Z',18,{1:total,2:total}),record('F',12,{1:total,2:total}),record('E',4,{1:64,2:1,3:total}));return out.join('\r\n')+'\r\n';
}
