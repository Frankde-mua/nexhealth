// OpenAI file transcription for the explicitly consented clinical scribe only.
// Never include upstream bodies, audio, prompts, transcripts or credentials in errors/logs.
const types={
 'audio/webm':{ext:'webm',mime:'audio/webm'},
 'audio/mp4':{ext:'m4a',mime:'audio/mp4'},
 'audio/m4a':{ext:'m4a',mime:'audio/mp4'},
 'audio/x-m4a':{ext:'m4a',mime:'audio/mp4'},
 'audio/ogg':{ext:'ogg',mime:'audio/ogg'},
 'audio/wav':{ext:'wav',mime:'audio/wav'},
 'audio/x-wav':{ext:'wav',mime:'audio/wav'}
};
export function audioFormat(mime){const k=String(mime||'').split(';')[0].trim().toLowerCase();return Object.hasOwn(types,k)?types[k]:null}
export function recordingFormat(audio,mime){
 const f=audioFormat(mime);if(!f)throw Error('Unsupported audio format. Record again using the in-app recorder.');
 if(!Buffer.isBuffer(audio)||!audio.length)throw Error('Empty recording. Record again and wait for the recording to finish.');
 if(audio.length>20*1024*1024)throw Error('Recording exceeds 20 MB; use a shorter recording.');
 // Validate the container header before forwarding it. Audio-only MP4 is labelled M4A.
 const sig=audio.subarray(0,4).toString('hex');
 const ext=sig==='1a45dfa3'?'webm':sig==='4f676753'?'ogg':audio.subarray(4,8).toString()==='ftyp'?'m4a':sig==='52494646'&&audio.subarray(8,12).toString()==='WAVE'?'wav':null;
 if(ext!==f.ext)throw Error('Recording container is incomplete or does not match its format. Please record again and stop before uploading.');
 return f;
}
export class ProviderFailure extends Error {
 constructor(stage,status,reason,requestId){super(stage+' failed'+(status?' (HTTP '+status+')':'')+': '+reason+(requestId?' [Ref: '+requestId+']':''));this.name='ProviderFailure';this.statusCode=502}
}
async function safeFailure(res,stage,log){
 let code='',param='';try{const b=await res.json();code=b?.error?.code;param=b?.error?.param}catch{}
 const status=res.status;let reason='Provider rejected the request. Check the server configuration.';
 if(status===401||code==='invalid_api_key')reason='OpenAI API key rejected. Ask the administrator to check OPENAI_API_KEY.';
 else if(status===403)reason='OpenAI project or API key lacks access to this operation.';
 else if(status===429&&code==='insufficient_quota')reason='OpenAI API quota or billing exhausted. Ask the administrator to check API billing and limits.';
 else if(status===429)reason='OpenAI rate limit reached. Wait briefly and retry.';
 else if(status===404||code==='model_not_found'||param==='model')reason='Configured OpenAI model is unavailable or invalid. Check the model setting and project access.';
 else if(status===413)reason='Audio file exceeds the provider upload limit.';
 else if(status===400||status===415||status===422)reason=stage==='Transcription'?'OpenAI rejected the audio format or request. Record again; if it persists, check TRANSCRIPTION_MODEL.':'OpenAI rejected the clinical draft request. Check OPENAI_MODEL.';
 else if(status>=500)reason='OpenAI service temporarily unavailable. Retry later.';
 const raw=res.headers?.get('x-request-id');const ref=typeof raw==='string'&&/^req_[a-zA-Z0-9_-]{1,100}$/.test(raw)?raw:undefined;
 log({stage,status,reason,requestId:ref});
 throw new ProviderFailure(stage,status,reason,ref);
}
export async function openaiJson(url,init,stage,request=fetch,log=entry=>console.warn('[clinical-ai]',JSON.stringify(entry))){
 let res;try{res=await request(url,{...init,redirect:'error',signal:AbortSignal.timeout(90000)})}catch(e){
 const reason=['TimeoutError','AbortError'].includes(e?.name)?'OpenAI request timed out; retry later.':'OpenAI service unreachable; check the server connection.';
 log({stage,reason});throw new ProviderFailure(stage,null,reason);
 }
 if(!res.ok)await safeFailure(res,stage,log);
 try{return await res.json()}catch{const reason='OpenAI returned an invalid JSON response.';log({stage,reason});throw new ProviderFailure(stage,res.status,reason)}
}
export async function transcribeRecording(audio,mime,env=process.env,request=fetch,log){
 const f=recordingFormat(audio,mime);
 const key=env.OPENAI_API_KEY?.trim();if(!key||env.CLINICAL_AI_ENABLED!=='true')throw Error('Clinical AI is disabled or not configured');
 const model=env.TRANSCRIPTION_MODEL?.trim()||'gpt-transcribe';
 const body=new FormData();body.append('file',new Blob([audio],{type:f.mime}),'session.'+f.ext);body.append('model',model);
 const j=await openaiJson('https://api.openai.com/v1/audio/transcriptions',{method:'POST',headers:{Authorization:'Bearer '+key},body},'Transcription',request,log);
 if(typeof j?.text!=='string'||!j.text.trim())throw Error('No speech was transcribed. Check the microphone and record clear speech again.');
 return j.text;
}
