import {randomUUID} from 'node:crypto';
import {guard,speechTest,codingTest,fixtureText,reasoningPrompt} from './dual-ai.mjs';
import {syntheticRequest} from './fcc-test.mjs';
const check=(u,a,env)=>{guard(u,env);if(!u.id||a.syntheticAcknowledged!==true)throw Error('Synthetic consent acknowledgement required')};
export async function generateSynthetic(s,u,a,lookup,env=process.env,request=fetch){
 check(u,a,env);const speech=await speechTest(s,u,env,request);if(!speech.ok)throw Error('Speech test did not match reference; no draft created');
 const route=s.aiGatewayRoutes?.diagnostic;let reasoning;
 if(route?.provider==='fcc')reasoning=await codingTest(s,u,lookup,env,request);
 else if(route?.provider==='openai'&&env.OPENAI_API_KEY){const result=await syntheticRequest('https://api.openai.com/v1/chat/completions',env.OPENAI_API_KEY,route.model,reasoningPrompt,['R05','ABSTAIN'],request);const candidate=await lookup('R05');reasoning={...result,candidate};}
 else throw Error('Save FCC or OpenAI diagnostic route first');
 if(!reasoning.ok||reasoning.candidate?.code!=='R05')throw Error('Synthetic reasoning or catalogue validation failed');
 return {id:randomUUID(),owner:u.id,synthetic:true,original:speech.transcript,transcript:fixtureText,complaint:'Cough for three days',examination:'Not documented',treatment:'Not documented',candidate:{code:'R05',description:reasoning.candidate.description,evidence:fixtureText},primary:'R05',status:'draft',revision:1,posted:false,routes:JSON.stringify(s.aiGatewayRoutes),audit:[{action:'generated',actor:u.id,at:new Date().toISOString()}]};
}
export function scribeView(s,u,env=process.env){guard(u,env);return (s.syntheticScribes||[]).filter(d=>d.owner===u.id).map(({routes,...d})=>d)}
export function storeSynthetic(s,u,a,d,env=process.env){check(u,a,env);if(d.owner!==u.id||d.routes!==JSON.stringify(s.aiGatewayRoutes))throw Error('Routing changed; rerun test');s.syntheticScribes??=[];if(s.syntheticScribes.length>=200)throw Error('Synthetic draft capacity reached');s.syntheticScribes.push(d);return scribeView(s,u,env)}
export async function reviewSynthetic(s,u,a,lookup,env=process.env){check(u,a,env);const d=(s.syntheticScribes||[]).find(x=>x.id===a.id&&x.owner===u.id);if(!d||d.status!=='draft'||d.revision!==a.revision)throw Error('Draft unavailable or changed');if(!['edit','approve','abstain'].includes(a.action))throw Error('Invalid review action');if(a.action==='edit'){if(![fixtureText,'Fictional test patient reports cough for three days'].includes(a.transcript))throw Error('Only fixed synthetic transcript variants allowed');d.transcript=a.transcript;}else if(a.action==='approve'){const row=await lookup(d.primary);if(row?.code!==d.primary||row.description!==d.candidate.description)throw Error('Catalogue changed; regenerate draft');d.status='approved-synthetic';}else d.status='abstained';d.revision++;d.audit.push({action:a.action,actor:u.id,at:new Date().toISOString()});return scribeView(s,u,env)}
