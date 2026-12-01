import test from 'node:test';
import assert from 'node:assert/strict';
import {pharmacyAgent} from './pharmacy-agent.mjs';
import {monitorMedication,medicationView} from './medication-agent.mjs';
const now='2026-12-01T12:00:00Z', u={id:'p',role:'pharmacy',verified:true};
const batch=(id,owner,quantity,expiry)=>({id,owner,quantity,expiry,medication:'Medicine',strength:'10 mg',batch:id,medicineCode:'MED001'});
test('pharmacy monitoring isolates stock, excludes reservations and expiry, and matches both request types',()=>{
 const s={users:[u],inventory:[batch('a','p',10,'2027-01-01'),batch('b','p',4,'2026-12-15'),batch('c','p',99,'2026-12-01'),batch('d','other',100,'2026-12-15')],requests:[{id:'reserved',name:'Medicine',strength:'10 mg',required:6,offers:[{provider:'p',status:'Accepted',stage:1,qty:6,stockBatchId:'a'}]},{id:'donation',kind:'donation',name:'Medicine',strength:'10 mg',required:12,offers:[]},{id:'purchase',kind:'purchase',name:'Medicine',strength:'10 mg',required:5,offers:[]}],medicationPolicies:[{id:'policy',owner:'p',medicineCode:'MED001',medication:'Medicine',strength:'10 mg',enabled:true,minimum:9,quantity:20,critical:true}]};
 const result=pharmacyAgent(s,u,now);assert.deepEqual(result.expiry.map(x=>[x.id,x.expired]),[['b',false],['c',true]]);assert.deepEqual(result.matches.map(x=>[x.kind,x.available]),[['donation',8],['purchase',8]]);assert.equal(pharmacyAgent(s,{...u,verified:false},now),null);assert.equal(pharmacyAgent(s,{...u,role:'practice'},now),null);monitorMedication(s,now);assert.equal(medicationView(s,u).alerts[0].available,8);assert.equal(medicationView(s,u).alerts[0].critical,true);assert.deepEqual(medicationView(s,{...u,id:'other'}).alerts,[]);
});
