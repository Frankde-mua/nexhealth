import {guard,speechTest,fixtureText} from './dual-ai.mjs';
// Only a fixed server-side recording is permitted. No microphone or client audio.
export async function livePreview(s,u,a,env=process.env,request=fetch){
 guard(u,env);
 if(a.syntheticAcknowledged!==true||Object.keys(a).some(k=>!['action','syntheticAcknowledged'].includes(k)))throw Error('Fixed synthetic preview acknowledgement required');
 const result=await speechTest(s,u,env,request);
 if(!result.ok)return {ok:false,reason:result.reason||'Reference mismatch'};
 // Replay verified words, not streaming inference or model timestamps.
 const words=fixtureText.split(' ');
 return {ok:true,mode:'synthetic-replay',segments:words.map((word,i)=>({sequence:i+1,text:word})),elapsedMs:result.elapsedMs};
}
