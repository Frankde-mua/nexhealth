// Explicitly negotiate a browser-supported audio-only container.
export function createAudioRecorder(stream:MediaStream){
 if(typeof MediaRecorder==='undefined')throw Error('Audio recording is not supported by this browser.');
 for(const mimeType of ['audio/mp4;codecs=mp4a.40.2','audio/mp4','audio/webm;codecs=opus','audio/webm','audio/ogg;codecs=opus','audio/ogg']){
  if(!MediaRecorder.isTypeSupported(mimeType))continue;
  try{return new MediaRecorder(stream,{mimeType})}catch{/* try the next supported container */}
 }
 throw Error('No supported audio recording format. Try another browser.');
}
export function completedAudio(chunks:Blob[],recorder:MediaRecorder){
 const type=chunks.find(chunk=>chunk.type)?.type||recorder.mimeType;
 const blob=new Blob(chunks,{type});
 if(!blob.size)throw Error('No audio recorded. Check microphone permission and record again.');
 return blob;
}
