import {test} from 'node:test';
import assert from 'node:assert/strict';
import {transport,Ledger,cases,choices} from '../core.ts';
const url=process.env.RELAY_TEST_URL;
const suite=(name,cb)=>test(name,{skip:!url},cb);
const record={id:'test-parcel',task:'parcel',choice:'Incorrect'};
const post=(r)=>fetch(url+'/reviews',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(r)});
suite('concurrent callers create one record',async()=>{
 const a=await Promise.all(Array.from({length:8},()=>post(record)));
 assert.deepEqual(a.map(x=>x.status).sort(),[200,200,200,200,200,200,200,201]);
 for(const x of a)assert.deepEqual(await x.json(),record);
});
suite('conflicting choice cannot overwrite original',async()=>{
 const r={...record,id:'conflict'};await post(r);
 await assert.rejects(transport(url)({...r,choice:'Supported'}),/Conflict/);
 assert.deepEqual(await transport(url)(r),r)
});
suite('invalid choices or extra fields rejected',async()=>{
 assert.equal((await post({...record,choice:'invalid'})).status,422);
 assert.equal((await post({...record,score:10})).status,422)
});
suite('server commit then connection loss followed by restart',async()=>{
 let data=null;const store={read:()=>data,write:t=>data=t};
 const send=transport(url);const ledger=new Ledger(store,async r=>{await send(r);throw Error('lost')},()=> 'lost',()=>{});
 ledger.decide('parcel','Incorrect');
 for(let i=0;i<100&&ledger.busy;i++)await new Promise(r=>setTimeout(r,15));
 assert.equal(ledger.busy,false);assert.equal(ledger.pending,1);
 assert.equal((await post({...record,id:'lost-parcel'})).status,200);
 const next=new Ledger(store,send,()=> 'unused',()=>{});await next.sync();assert.equal(next.pending,0)
});
suite('all six tasks accepted and echoed',async()=>{
 for(const task of cases){const r={id:'flow-'+task.id,task:task.id,choice:choices[task.answer]};
 assert.deepEqual(await transport(url)(r),r)}
});
