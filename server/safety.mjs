export function minorAt(dob,now=new Date().toISOString()){
 if(typeof dob!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(dob)||!Number.isFinite(Date.parse(dob))||new Date(dob).toISOString().slice(0,10)!==dob||dob>now.slice(0,10))return null;
 const today=now.slice(0,10);return Number(today.slice(0,4))-Number(dob.slice(0,4))-(today.slice(5)<dob.slice(5)?1:0)<18;
}
export function validRecordingConsent(c,p,now){
 const recipient=c.familyMemberId?(p.guardians||[]).find(g=>g.id===c.familyMemberId&&!g.archived):p;
 const consent=(c.consents||[]).filter(x=>x.scope==='audio-recording-and-ai').at(-1);
 if(!recipient||consent?.decision!=='granted'||consent.attested!==true)return false;
 const minor=minorAt(recipient.dob,now);if(minor===null)return false;
 if(consent.by==='guardian')return !c.familyMemberId&&(p.guardians||[]).some(g=>g.id===consent.guardianId&&!g.archived&&g.authority==='verified');
 return consent.by==='patient'&&!minor;
}
export function securityHeaders(production=false){return {'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Permissions-Policy':'camera=(self), microphone=(self), geolocation=()','Cache-Control':'no-store',...(production?{'Strict-Transport-Security':'max-age=31536000'}:{})};}
