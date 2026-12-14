import {randomUUID} from 'node:crypto';
import {existingDraft,draftHash,validateClaim} from './claim-validation.mjs';
// Local simulation only. No network transport or credentials are used.
export function simulateSwitch(s,u,x,a,now){
 if(u.role!=='practice'||!u.verified||u.disabled||x.owner!==u.id)throw Error('Operation not permitted');
 if(a.mode!=='simulation'||a.confirmed!==true)throw Error('Only explicitly confirmed simulation is supported');
 const c=x.claim;
 if(!existingDraft(x))throw Error('Generate a claim draft first');
 if(!c.file.sha256||draftHash(c.file.content)!==c.file.sha256)throw Error('Verified draft checksum required');
 const edi=s.ediSettings?.[u.id]||{};
 if(edi.method!==c.method||c.method!=='SwitchOn')throw Error('Configured EDI method must match the supported draft format');
 const errors=validateClaim({...x,claim:{...c,status:'ready'}},now);if(errors.length)throw Error(errors.join('; '));
 if(c.simulation){if(c.simulation.sha256!==c.file.sha256)throw Error('Draft changed; manual review required');return c.simulation;}
 const result={mode:'simulation',status:'simulated',reference:'SIM-'+randomUUID(),method:c.method,time:now,sha256:c.file.sha256,actor:u.id};
 c.simulation=result;c.history.push({actor:u.id,time:now,decision:'Simulated switching (not transmitted)'});return result;
}
