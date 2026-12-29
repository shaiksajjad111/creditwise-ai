import test from 'node:test';
import assert from 'node:assert/strict';
import {safeMerchants,safeSuggestions} from '../statement-policy.js';
test('merchant endpoint masks private identifiers and rejects invalid input',()=>{
 assert.deepEqual(safeMerchants({merchants:['UPI a@upi 1234567890']}),['UPI [identifier] [number]']);
 assert.throws(()=>safeMerchants({merchants:[]}));assert.throws(()=>safeMerchants({merchants:[123]}));
});
test('AI results whitelist category, confidence and index',()=>{
 assert.deepEqual(safeSuggestions({suggestions:[{index:0,category:'Food',confidence:'high'},{index:0,category:'Fuel',confidence:'high'},{index:1,category:'Shopping',confidence:'low'},{index:2,category:'Unknown',confidence:'high'},{index:9,category:'Food',confidence:'high'}]},3),[{index:0,category:'Food'}]);
});
