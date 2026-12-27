import test from 'node:test';
import assert from 'node:assert/strict';
import {bearer,authenticate,safeInput} from '../policy.js';
test('requires bearer token',()=>{assert.equal(bearer('Basic xyz'),null);assert.equal(bearer('Bearer token'),'token')});
test('rejects invalid auth without trusting supplied identities',async()=>{assert.equal(await authenticate('fake',{url:'https://example.com',key:'public',fetcher:async()=>({status:401,ok:false})}),null)});
test('verifies user through auth endpoint',async()=>{const u=await authenticate('token',{url:'https://example.com',key:'public',fetcher:async(url,options)=>{assert.equal(url,'https://example.com/auth/v1/user');assert.equal(options.headers.Authorization,'Bearer token');return {ok:true,json:async()=>({id:'real'})}}});assert.equal(u.id,'real')});
test('rejects invalid mode and malformed audio',()=>{assert.throws(()=>safeInput({mode:'other',text:'test'}));assert.throws(()=>safeInput({mode:'expense',audio:'invalid',mime:'text/plain'}));assert.equal(safeInput({mode:'expense',text:'food 100'}).mode,'expense')});
