import test from 'node:test';
import assert from 'node:assert/strict';
import {clinicalAction} from './clinical.mjs';
const u={id:'p',verified:true,role:'practice'};
test('family consultation has independent identity and rejects unknown members',()=>{const s={patients:[{id:'a',owner:'p',accountNumber:'PAT000001',guardians:[{id:'g',memberCode:'01'}]}]};const a={type:'clinical.schedule',patientId:'a',familyMemberId:'g',at:'2026-12-03T10:00:00Z',mode:'in-person',reason:'Review'};clinicalAction(s,u,a);assert.equal(s.consultations[0].familyMemberId,'g');assert.equal(s.consultations[0].memberCode,'01');assert.throws(()=>clinicalAction(s,u,{...a,familyMemberId:'unknown'}));});
