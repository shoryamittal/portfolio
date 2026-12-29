import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Ledger,choices,cases,correct,localDemo,load,transport} from '../core.ts';
const wait=()=>new Promise(resolve=>setTimeout(resolve,0));
function memory(){
  let value=null;
  return {read:()=>value,write:s=>value=s};
}
let id=0;
const start=(s=memory(),transmit=localDemo)=>new Ledger(s,transmit,()=>String(++id),()=>{});
const submit=(q,i=0)=>q.decide(cases[i].id,choices[cases[i].answer]);
test('reject a second tap and a skip',()=>{
 const q=start(); assert.equal(submit(q,1),false); assert.ok(submit(q));assert.equal(submit(q),false)
});
test('unknown verdict does not write',()=>{
 const q=start();assert.equal(q.decide('parcel','other'),false);assert.equal(q.store.read(),null)
});
test('preserve pending reviews during restart, then flush in order',async()=>{
 const s=memory(),calls=[];const a=start(s);a.pause(true);submit(a);submit(a,1);
 const b=start(s,async r=>{calls.push(r.task);return r});assert.equal(b.pending,2);
 await b.sync();assert.deepEqual(calls,[]);b.pause(false);await wait();
 assert.deepEqual(calls,['parcel','sales']);assert.equal(start(s).pending,0)
});
test('late receipt cannot drop a second decision',async()=>{
 let release;const q=start(memory(),r=>r.task==='parcel'?new Promise(f=>release=()=>f(r)):localDemo(r));
 submit(q);submit(q,1);await q.sync();q.pause(true);release();await wait();
 assert.equal(q.pending,1);assert.equal(q.state.rows.length,2);q.pause(false);await wait();assert.equal(q.pending,0)
});
test('wrong receipt never clears an item',async()=>{
 const q=start(memory(),async r=>({...r,id:'other'}));submit(q);await wait();assert.equal(q.pending,1)
});
test('lost acknowledgement replays the same ID',async()=>{
 const s=memory(),seen=[];let q=start(s,async r=>{seen.push(r.id);throw Error('lost')});
 submit(q);await wait();q=start(s,async r=>{seen.push(r.id);return r});await q.sync();
 assert.equal(q.pending,0);assert.equal(seen.length,2);assert.equal(seen[0],seen[1])
});
test('storage failure prevents transport',()=>{
 let sent=false;const q=start({read:()=>null,write:()=>{throw Error('full')}},async r=>{sent=true;return r});
 assert.throws(()=>submit(q),/full/);assert.equal(q.pending,0);assert.equal(sent,false)
});
test('reject corrupt data without overwriting it',()=>{
 const s=memory();s.write('{}');assert.throws(()=>load(s,String));assert.equal(s.read(),'{}')
});
test('completed offline session cannot discard pending decisions',async()=>{
 const q=start();q.pause(true);cases.forEach((_,i)=>submit(q,i));
 assert.equal(q.state.rows.filter(correct).length,cases.length);assert.equal(q.restart(),false);
 const session=q.state.session;q.pause(false);await wait();assert.ok(q.restart());assert.notEqual(session,q.state.session)
});
test('wrong answer is recorded and does not earn credit',()=>{
 const q=start();q.decide('parcel','Supported');assert.equal(correct(q.state.rows[0]),false)
});
test('permanent failures do not resend on background triggers or a new decision',async()=>{
 let canSend=false;const sent=[];
 const q=start(memory(),async r=>{sent.push(r.id);if(!canSend)throw Error('Conflict');return r});
 submit(q);await wait();assert.equal(q.blocked,true);assert.equal(q.retryable,false);
 await q.sync();await q.sync();
 submit(q,1);await wait();
 assert.equal(sent.length,1);assert.equal(q.pending,2);assert.match(q.notice,/Conflicting receipt/);
 canSend=true;await q.sync(true);
 assert.deepEqual(sent,[q.state.rows[0].id,q.state.rows[0].id,q.state.rows[1].id]);
 assert.equal(q.pending,0);
});
test('suspending before credentials are removed prevents new writes or sends',async()=>{
 const calls=[];const q=start(memory(),async r=>{calls.push(r);return r});
 q.pause(true);submit(q);
 assert.ok(q.suspend());assert.equal(q.suspend(),false);
 q.pause(false);await q.sync(true);assert.equal(submit(q,1),false);
 assert.equal(calls.length,0);assert.equal(q.pending,1);assert.equal(q.state.paused,true);
 q.resume();q.pause(false);await wait();assert.equal(calls.length,1);assert.equal(q.pending,0);
});
test('authenticated transport never follows redirects',async t=>{
 const record={id:'r-parcel',task:'parcel',choice:'Incorrect'};
 const send=t.mock.method(globalThis,'fetch',async (url,options)=>{
   assert.equal(url,'https://example.test/reviews');
   assert.equal(options.redirect,'error');
   return Response.json(record);
 });
 assert.deepEqual(await transport('https://example.test','secret')(record),record);
 assert.equal(send.mock.callCount(),1);
});
