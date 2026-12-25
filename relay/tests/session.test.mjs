import {test} from 'node:test';
import assert from 'node:assert/strict';
import {endpoint,login,restore,storageKey} from '../session.ts';
const origin='https://example.test',token='k'.repeat(43);
test('reject insecure URLs, embedded credentials and query strings',()=>{
 for(const value of ['http://example.test','https://user:pass@example.test','https://example.test?key=abc','file:///etc'])assert.throws(()=>endpoint(value));
 assert.equal(endpoint(origin+'/'),origin);
});
test('never restore a credential for a different backend',()=>{
 const raw=JSON.stringify({origin,token,reviewer:'a'});
 assert.equal(restore(raw,origin+'/other'),null);
 assert.equal(restore(raw,origin).reviewer,'a');
});
test('separate reviewer queues survive token rotation and exclude credentials',()=>{
 const session={origin,token,reviewer:'a'};
 const key=storageKey(session);
 assert.ok(!key.includes(token));
 assert.equal(key,storageKey({...session,token:'new'}));
 assert.notEqual(key,storageKey({...session,reviewer:'b'}));
 assert.notEqual(key,storageKey(null));
});
test('sign-in validates credentials and profile',async t=>{
 const stub=t.mock.method(globalThis,'fetch',async(url,opts)=>{
    assert.equal(url,origin+'/me');assert.equal(opts.headers.Authorization,'Bearer '+token);
    return Response.json({reviewer:'demo',synced:0});
 });
 await assert.rejects(login(origin,'bad'));
 assert.equal(stub.mock.callCount(),0);
 assert.equal((await login(origin,token)).reviewer,'demo');
 stub.mock.mockImplementation(async()=>new Response(null,{status:401}));
 await assert.rejects(login(origin,token));
});
