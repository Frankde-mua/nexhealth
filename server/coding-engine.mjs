import {guard} from './dual-ai.mjs';
// Fixed server-owned evidence only. No patient input or external inference.
export const cases=Object.freeze({respiratory:Object.freeze({label:'Cough and fatigue',evidence:Object.freeze([{text:'Fictional patient reports cough for three days.',term:'cough'},{text:'Fictional patient reports fatigue.',term:'fatigue'}])}),headache:Object.freeze({label:'Headache and nausea',evidence:Object.freeze([{text:'Fictional patient reports headache.',term:'headache'},{text:'Fictional patient reports nausea.',term:'nausea'}])})});
export async function codingPreview(u,a,search,lookup,env=process.env){
 guard(u,env);if(!Object.hasOwn(cases,a.caseId)||a.syntheticAcknowledged!==true)throw Error('Select and acknowledge a synthetic case');
 const fixture=cases[a.caseId], candidates=[];
 try{for(const e of fixture.evidence){const rows=await search(e.term);for(const row of rows){const desc=row.description.toLowerCase();const match=new RegExp('\\b'+e.term+'\\b','i');if(!match.test(desc))continue;const verified=await lookup(row.code);if(!verified||verified.description!==row.description||!/^R[0-9]{2}(?:\\.[0-9A-Z]+)?$/.test(verified.code))continue;const score=desc.trim()===e.term?100:60; candidates.push({code:verified.code,description:verified.description,referenceVersion:verified.reference_version,evidence:e.text,term:e.term,score});}}}catch{throw Error('ICD-10 catalogue retrieval failed')}
 candidates.sort((a,b)=>b.score-a.score||a.code.localeCompare(b.code));const unique=[...new Map(candidates.map(c=>[c.code,c])).values()];
 const primary=unique.find(c=>c.term===fixture.evidence[0].term)||null;const secondary=unique.find(c=>c.term===fixture.evidence[1].term&&c.code!==primary?.code)||null;
 return {caseId:a.caseId,evidence:fixture.evidence,candidates:unique,primary,secondary,reviewRequired:true,posted:false};
}
