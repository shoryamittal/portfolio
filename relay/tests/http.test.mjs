import {test} from 'node:test';
import assert from 'node:assert/strict';
import {transport,Ledger,cases,choices} from '../core.ts';
const url=process.env.RELAY_TEST_URL;
const suite=(name,cb)=>test(name,{skip:!url},cb);
const token=process.env.RELAY_TEST_TOKEN;
const bearer=t=>({Authorization:'Bearer '+t});
const record={id:'test-parcel',task:'parcel',choice:'Incorrect'};
const post=(r)=>fetch(url+'/reviews',{method:'POST',headers:{...bearer(token),'content-type':'application/json'},body:JSON.stringify(r)});
suite('concurrent callers create one record',async()=>{
 const a=await Promise.all(Array.from({length:8},()=>post(record)));
 assert.deepEqual(a.map(x=>x.status).sort(),[200,200,200,200,200,200,200,201]);
 for(const x of a)assert.deepEqual(await x.json(),record);
});
suite('conflicting choice cannot overwrite original',async()=>{
 const r={...record,id:'conflict'};await post(r);
 await assert.rejects(transport(url,token)({...r,choice:'Supported'}),/Conflict/);
 assert.deepEqual(await transport(url,token)(r),r)
});
suite('invalid choices or extra fields rejected',async()=>{
 assert.equal((await post({...record,choice:'invalid'})).status,422);
 assert.equal((await post({...record,score:10})).status,422)
});
suite('server commit then connection loss followed by restart',async()=>{
 let data=null;const store={read:()=>data,write:t=>data=t};
 const send=transport(url,token);const ledger=new Ledger(store,async r=>{await send(r);throw Error('lost')},()=> 'lost',()=>{});
 ledger.decide('parcel','Incorrect');
 for(let i=0;i<100&&ledger.busy;i++)await new Promise(r=>setTimeout(r,15));
 assert.equal(ledger.busy,false);assert.equal(ledger.pending,1);
 assert.equal((await post({...record,id:'lost-parcel'})).status,200);
 const next=new Ledger(store,send,()=> 'unused',()=>{});await next.sync();assert.equal(next.pending,0)
});
suite('all six tasks accepted and echoed',async()=>{
 for(const task of cases){const r={id:'flow-'+task.id,task:task.id,choice:choices[task.answer]};
 assert.deepEqual(await transport(url,token)(r),r)}
});
suite('unauthenticated writes and profile reads are rejected',async()=>{
  assert.equal((await fetch(url+'/me')).status,401);
  assert.equal((await fetch(url+'/reviews',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(record)})).status,401);
});
suite('expired, rotated and revoked keys cannot log in',async()=>{
  for(const name of ['OLD','EXPIRED','REVOKED']){
    const r=await fetch(url+'/me',{headers:bearer(process.env['RELAY_TEST_'+name])});
    assert.equal(r.status,401);
  }
});
suite('client retains unsent items on authentication failure',async()=>{
  const q=new Ledger({read:()=>null,write:()=>{}},transport(url,'invalid'),()=> 'bad',()=>{});
  q.decide('parcel','Supported');
  while(q.busy)await new Promise(r=>setTimeout(r,10));
  assert.equal(q.pending,1);assert.equal(q.retryable,false);assert.match(q.notice,/expired/);
});
suite('two reviewers can use the same ID independently',async()=>{
  const second=process.env.RELAY_TEST_SECOND;
  const status=async()=> (await fetch(url+'/me',{headers:bearer(second)})).json();
  assert.deepEqual(await status(),{reviewer:'second',synced:0});
  const other={...record,choice:'Supported'};
  assert.deepEqual(await transport(url,second)(other),other);
  assert.deepEqual(await status(),{reviewer:'second',synced:1});
  assert.deepEqual(await transport(url,token)(record),record);
});
suite('request tracing, timing and no-store headers',async()=>{
  const r=await fetch(url+'/ready');
  assert.equal(r.status,200);
  assert.match(r.headers.get('x-request-id'),/^[0-9a-f]{32}$/);
  assert.match(r.headers.get('server-timing'),/^app;dur=/);
  assert.equal(r.headers.get('cache-control'),'no-store');
});
suite('bad inputs cannot reflect submitted text',async()=>{
  let r=await post({...record,choice:'PRIVATE_VALUE'});
  assert.equal(r.status,422);assert.doesNotMatch(await r.text(),/PRIVATE_VALUE/);
  assert.equal((await post({...record,id:'z'.repeat(3000)})).status,413);
});
