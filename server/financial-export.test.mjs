import test from 'node:test';import assert from 'node:assert/strict';import {financialReport,csvReport} from './financial-export.mjs';
const u={id:'a',verified:true,role:'practice'},invoice={id:'i',owner:'a',issuedAt:'2026-12-01',amountCents:11500,netCents:10000,vatCents:1500,credits:[{time:'2026-12-02',amountCents:5750,netCents:5000,vatCents:750}],refunds:[{time:'2026-12-03',amountCents:5750}]};
test('turnover reverses original VAT once and isolates owner',()=>{const r=financialReport({invoices:[invoice,{...invoice,owner:'b'}]},u,new URLSearchParams('kind=monthly'));assert.deepEqual(r.rows,[['ZAR','2026-12',57.5,50,7.5,0]])});
test('CSV escapes formula strings and quotes',()=>assert.equal(csvReport({columns:['Name'],rows:[['=1+1'],['a"b']],warnings:[]}),`"Name"\r\n"'=1+1"\r\n"a""b"`));
test('rejects unverified access',()=>assert.throws(()=>financialReport({}, {...u,verified:false},new URLSearchParams())));
