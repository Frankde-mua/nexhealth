import test from 'node:test';
import assert from 'node:assert/strict';
import {audioFormat,recordingFormat,transcribeRecording,ProviderFailure} from './transcription.mjs';
import {generateScribe} from './scribe.mjs';
const env={CLINICAL_AI_ENABLED:'true',OPENAI_API_KEY:'fixture-only-key',TRANSCRIPTION_MODEL:'whisper-1',OPENAI_MODEL:'gpt-4.1-mini'};
const audio=Buffer.from('00000018667479704d34412000000000','hex');
const good=()=>new Response(JSON.stringify({text:'Synthetic speech test'}),{status:200});
const reject=(status,code,param)=>new Response(JSON.stringify({error:{code,param,message:'sensitive upstream data must not be disclosed'}}),{status,headers:{'x-request-id':'req_fixture'}});
test('mobile MP4 audio is sent as a finalized M4A upload with explicit model and MIME',async()=>{
 let calls=0;const result=await transcribeRecording(audio,'audio/mp4; codecs=mp4a.40.2',env,async(url,opts)=>{
 calls++;assert.equal(url,'https://api.openai.com/v1/audio/transcriptions');assert.equal(opts.body.get('model'),'whisper-1');const f=opts.body.get('file');assert.equal(f.name,'session.m4a');assert.equal(f.type,'audio/mp4');assert.deepEqual(Buffer.from(await f.arrayBuffer()),audio);assert.equal(opts.redirect,'error');return good();
 });assert.equal(result,'Synthetic speech test');assert.equal(calls,1);
});
test('default model is current file transcription model; explicit setting retained',async()=>{await transcribeRecording(audio,'audio/mp4',{...env,TRANSCRIPTION_MODEL:''},async(url,o)=>{assert.equal(o.body.get('model'),'gpt-transcribe');return good()})});
test('formats are checked before external upload',async()=>{assert.equal(audioFormat('constructor'),null);assert.equal(recordingFormat(Buffer.from('1a45dfa3','hex'),'audio/webm').ext,'webm');assert.equal(recordingFormat(Buffer.from('4f676753','hex'),'audio/ogg').ext,'ogg');assert.throws(()=>recordingFormat(Buffer.from('bad'),'audio/mp4'),/container/);let calls=0;await assert.rejects(transcribeRecording(Buffer.from('bad'),'audio/mp4',env,()=>{calls++}),/container/);assert.equal(calls,0)});
test('provider failures distinguish quota, key, model, format, rate and service without leaking response',async()=>{
 for(const [status,code,param,pattern] of [[401,'invalid_api_key',null,/key rejected/],[429,'insufficient_quota',null,/quota or billing/],[429,'rate_limit_exceeded',null,/rate limit/],[400,'invalid_value','model',/model is unavailable/],[400,'invalid_file','file',/audio format/],[503,null,null,/temporarily unavailable/]]){
 const entries=[];await assert.rejects(transcribeRecording(audio,'audio/mp4',env,async()=>reject(status,code,param),x=>entries.push(x)),e=>e instanceof ProviderFailure&&pattern.test(e.message)&&e.message.includes('req_fixture')&&!e.message.includes('sensitive'));assert.equal(entries.length,1);assert.ok(!JSON.stringify(entries).includes('sensitive'));assert.ok(!JSON.stringify(entries).includes(env.OPENAI_API_KEY));
 }
});
test('network and malformed JSON failures are actionable and safe',async()=>{await assert.rejects(transcribeRecording(audio,'audio/mp4',env,async()=>{throw Error('secret')},()=>{}),/unreachable/);await assert.rejects(transcribeRecording(audio,'audio/mp4',env,async()=>new Response('not JSON'),()=>{}),/invalid JSON/);await assert.rejects(transcribeRecording(audio,'audio/mp4',env,async()=>new Response('{"text":" "}'),()=>{}),/No speech/);});
test('consent check between transcription and draft stops second request',async()=>{let count=0;await assert.rejects(generateScribe(audio,'audio/mp4',{env,request:async()=>{count++;return good()},beforeDraft:async()=>{throw Error('Consent withdrawn')}}),/Consent withdrawn/);assert.equal(count,1)});
test('successful transcription and draft remain distinct processing stages',async()=>{let count=0;const output=await generateScribe(audio,'audio/mp4',{env,request:async(url,opt)=>{count++;if(count===1)return good();assert.equal(url,'https://api.openai.com/v1/responses');assert.equal(JSON.parse(opt.body).store,false);return new Response(JSON.stringify({output:[{content:[{type:'output_text',text:'Synthetic draft'}]}]}))}});assert.deepEqual(output,{transcript:'Synthetic speech test',draft:'Synthetic draft'});assert.equal(count,2)});
