import {syntheticRequest} from './fcc-test.mjs';
import {readFile} from 'node:fs/promises';
export const fixtureText='Fictional test patient reports cough for three days.';
export const reasoningPrompt='Synthetic coding exercise only. Fictional test patient reports cough for three days. Select a symptom code from R05 (cough), or abstain. Return only R05 or ABSTAIN.';
export function guard(u,env){if(u?.role!=='admin'||!u.verified||u.disabled||u.staffId)throw Error('Administrator required');if(env.AI_GATEWAY_ENABLED!=='true'||env.AI_GATEWAY_TEST_ONLY!=='true')throw Error('Synthetic testing disabled')}
export async function speechTest(s,u,env=process.env,request=fetch){
 guard(u,env);const r=s.aiGatewayRoutes?.transcription;
 if(!r||!['parakeet','openai'].includes(r.provider))throw Error('Save speech route first');
 const local=r.provider==='parakeet';
 if(local&&!env.NVIDIA_ASR_URL)throw Error('Configure NVIDIA_ASR_URL');
 let url;try{url=new URL(local?env.NVIDIA_ASR_URL:'https://api.openai.com/v1/audio/transcriptions')}catch{throw Error('Invalid speech endpoint')}
 if(url.username||url.password||url.search||url.hash||url.pathname!=='/v1/audio/transcriptions'||!(url.protocol==='https:'||url.protocol==='http:'&&url.hostname==='127.0.0.1'))throw Error('Invalid speech endpoint');
 const key=local?env.NVIDIA_ASR_API_KEY:env.OPENAI_API_KEY;if(!key||local&&key.length<32)throw Error('Missing or invalid speech credential');
 const form=new FormData();form.append('model',r.model);form.append('file',new Blob([await readFile(new URL('./fixtures/synthetic-cough.wav',import.meta.url))],{type:'audio/wav'}),'synthetic.wav');
 const start=Date.now();let res;try{res=await request(url.href,{method:'POST',headers:{Authorization:'Bearer '+key},body:form,redirect:'error',signal:AbortSignal.timeout(90000)})}catch(e){return {ok:false,reason:e.name==='TimeoutError'||e.name==='AbortError'?'Speech request timed out':'Speech service unreachable'}}
 if(!res.ok)return {ok:false,status:res.status,reason:'Speech service rejected request'};
 let j;try{j=await res.json()}catch{return {ok:false,reason:'Invalid speech response'}}
 if(typeof j.text!=='string'||!j.text.trim()||j.text.length>2000)return {ok:false,reason:'Empty or invalid transcript'};
 const normalize=t=>t.toLowerCase().replace(/[^a-z0-9 ]/g,'').replace(/ +/g,' ').trim();
 const ok=normalize(j.text)===normalize(fixtureText);
 return {ok,transcript:j.text,expected:fixtureText,elapsedMs:Date.now()-start,reason:ok?undefined:'Transcript differs from reference; review required'};
}
export async function codingTest(s,u,lookup,env=process.env,request=fetch){guard(u,env);const route=s.aiGatewayRoutes?.diagnostic;if(!route||route.provider!=='fcc')throw Error('Save FCC diagnostic route first');let candidate;try{candidate=await lookup('R05')}catch{throw Error('ICD-10 catalogue lookup failed')}if(!candidate||candidate.code!=='R05')throw Error('Synthetic code unavailable in active database catalogue');const url=new URL(env.FCC_BASE_URL||'http://127.0.0.1:8082/v1');if(url.username||url.password||url.search||url.hash||url.pathname!=='/v1'||!(url.protocol==='https:'&&/^[a-z0-9-]+\.onrender\.com$/.test(url.hostname)||url.protocol==='http:'&&(/^[a-z0-9-]+$/.test(url.hostname)||url.hostname==='127.0.0.1')&&['8082','10000'].includes(url.port)))throw Error('Invalid FCC endpoint');if(!env.FCC_API_KEY)throw Error('Missing FCC token');const result=await syntheticRequest(url.href+'/chat/completions',env.FCC_API_KEY,route.model,reasoningPrompt,['R05','ABSTAIN'],request);return {...result,candidate:result.ok?candidate:null,reviewRequired:true};}
