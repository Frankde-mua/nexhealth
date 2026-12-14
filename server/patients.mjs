import {randomUUID} from 'node:crypto';
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const text=(v,max=160)=>typeof v==='string'&&v.trim().length>0&&v.length<=max;
const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
export const profileFields=['surname','identityNumber','gender','telephone','email','address','medicalAid','patientType','medicalAidCode','medicalAidPlan','mainMemberName','mainMemberSurname','mainMemberId','memberRelationship','membershipStatus','membershipNumber','dependantCode','allergies','chronicConditions','medicalHistory','emergencyName','emergencyContact'];
function profile(a){const out={};for(const k of profileFields){if(a[k]===undefined)continue;check(typeof a[k]==='string'&&a[k].length<=1000,'Invalid '+k);out[k]=a[k].trim()}return out}
export function assignAccountNumbers(s){
 s.patientAccountCounters??={};
 for(const p of s.patients||[]){if(p.accountNumber){const n=Number(p.accountNumber.slice(3));if(Number.isSafeInteger(n))s.patientAccountCounters[p.owner]=Math.max(s.patientAccountCounters[p.owner]||0,n)}}
 for(const p of s.patients||[]){if(!p.accountNumber){const n=(s.patientAccountCounters[p.owner]||0)+1;s.patientAccountCounters[p.owner]=n;p.accountNumber='PAT'+String(n).padStart(6,'0')}}
}
// Family profiles retain their existing IDs and share the account holder number.
export function assignFamilyAccounts(s){
 for(const p of s.patients||[]){
  if(!p.accountNumber)continue;
  p.memberCode='00';p.guardians??=[];
  let n=Math.max(p.familyMemberCounter||0,...p.guardians.map(g=>Number(g.memberCode)||0));
  const used=new Set(['00']);
  for(const g of p.guardians){
   if(!g.memberCode||used.has(g.memberCode))g.memberCode=String(++n).padStart(2,'0');
   used.add(g.memberCode);g.accountNumber=p.accountNumber;
  }
  p.familyMemberCounter=n;
 }
}
export function hasPatientLinks(s,id){return Object.entries(s).some(([k,v])=>k!=="patients"&&Array.isArray(v)&&v.some(x=>x?.patientId===id||x?.patient_id===id))}
export function patientView(s,u){return u.verified&&u.role==='practice'?(s.patients||[]).filter(p=>p.owner===u.id).map(p=>({...p,canDelete:!hasPatientLinks(s,p.id)})):[]}
export function patientAction(s,u,a,now=new Date().toISOString(),databaseAllocation=false){
 check(u.verified&&u.role==='practice','Verified practice required');s.patients??=[];if(!databaseAllocation){assignAccountNumbers(s);assignFamilyAccounts(s);}
 const audit=(p,action)=>{p.history.push({time:now,actor:u.id,action})};
 if(a.type==='patient.create'){
 check(text(a.name)&&date(a.dob)&&a.dob<=now.slice(0,10),'Valid name and birth date required');
 const p={id:randomUUID(),owner:u.id,name:a.name.trim(),dob:a.dob,profile:profile(a),registeredAt:now,guardians:[],history:[],archived:false};s.patients.push(p);if(!databaseAllocation){assignAccountNumbers(s);assignFamilyAccounts(s);}audit(p,'Patient registered');return;
 }
 const p=s.patients.find(p=>p.id===a.patientId&&p.owner===u.id);check(p,'Patient not found');
 if(a.type==='patient.archive'){p.archived=true;audit(p,'Patient archived');return}
 if(a.type==='patient.unarchive'){p.archived=false;audit(p,'Patient restored');return}
 if(a.type==='patient.delete'){check(!hasPatientLinks(s,p.id),'Patient has linked records and cannot be deleted');s.patients=s.patients.filter(x=>x.id!==p.id);return}
 if(a.type==='patient.update'){check(text(a.name)&&date(a.dob)&&a.dob<=now.slice(0,10),'Valid name and birth date required');p.name=a.name.trim();p.dob=a.dob;p.profile={...p.profile,...profile(a)};audit(p,'Patient details updated');return}
 check(!p.archived,'Patient archived');
 if(a.type==='patient.guardian'){
 check(text(a.name)&&text(a.relationship)&&text(a.contact||a.telephone)&&['pending','verified'].includes(a.authority),'Invalid guardian details');
 check(a.authority!=='verified'||a.attested===true,'Authority verification attestation required');
 if(a.dob!==undefined)check(date(a.dob)&&a.dob<=now.slice(0,10),'Valid birth date required');
 p.guardians.push({dob:a.dob,profile:profile(a),id:randomUUID(),name:a.name.trim(),relationship:a.relationship,contact:a.contact||a.telephone,authority:a.authority,recordedAt:now});assignFamilyAccounts(s);audit(p,'Guardian relationship recorded');return;
 }
 if(a.type==='patient.revoke'){const g=p.guardians.find(g=>g.id===a.guardianId);check(g,'Guardian not found');g.authority='revoked';audit(p,'Guardian authority revoked');return}
 throw Error('Unknown patient action');
}
