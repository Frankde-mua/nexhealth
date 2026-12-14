import {randomUUID} from 'node:crypto';
import {existingDraft,draftHash} from './claim-validation.mjs';
// Local test responses only. Never represent these as payer acknowledgements.
export function recordSimulationResponse(s,u,x,a,now){
 if(u.role!=='practice'||!u.verified||u.disabled||x.owner!==u.id)throw Error('Operation not permitted');
 const c=x.claim, sim=c?.simulation;
 if(a.mode!=='simulation'||a.confirmed!==true||!sim||sim.mode!=='simulation'||a.reference!==sim.reference)throw Error('Matching confirmed local simulation required');
 if(!existingDraft(x)||!c.file.sha256||sim.sha256!==c.file.sha256||draftHash(c.file.content)!==sim.sha256)throw Error('Draft integrity check failed');
 const status=a.status, allowed=['accepted','partial','rejected','review'];
 if(!allowed.includes(status))throw Error('Invalid response status');
 const amount=a.acceptedCents, total=x.amountCents;
 if(!Number.isSafeInteger(total)||total<=0||!Number.isSafeInteger(amount)||amount<0||amount>total|| (status==='accepted'&&amount!==total)||(status==='partial'&&(amount<=0||amount>=total))||(['rejected','review'].includes(status)&&amount!==0))throw Error('Invalid simulated accepted amount');
 const reason=typeof a.reason==='string'?a.reason.trim():'';
 if(reason.length>500||(/[\x00-\x1f\x7f]/.test(reason))||(['partial','rejected','review'].includes(status)&&!reason))throw Error('Valid response reason required');
 const previous=c.simulationResponse;
 if(previous){if(previous.status===status&&previous.acceptedCents===amount&&previous.reason===reason)return previous;if(previous.status!=='review')throw Error('Final simulated response already recorded; manual review required');}
 const response={id:randomUUID(),mode:'simulation',reference:sim.reference,status,acceptedCents:amount,reason,time:now,actor:u.id};
 (c.simulationResponses??=[]).push(response);c.simulationResponse=response;
 c.history.push({actor:u.id,time:now,decision:'Local simulated response: '+status});return response;
}
