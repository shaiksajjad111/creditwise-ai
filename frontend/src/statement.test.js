import test from 'node:test';
import assert from 'node:assert/strict';
import {parseCSV,parsePDFLines,suggest,redact,merchantKey,canSave,similar,csvRows} from './statement.js';
test('known merchants versus ambiguous names',()=>{
 assert.equal(suggest('SAI TEA POINT').category,'Tea & Snacks');
 assert.equal(suggest('UPI RAMESH KUMAR').category,'');
 assert.equal(suggest('AMAZON PAY INDIA').category,'');
 assert.equal(suggest('UPI RAMESH KUMAR',{'upi ramesh kumar':'Tea & Snacks'}).category,'Tea & Snacks');
 assert.equal(merchantKey('UPI example@upi'),'');
});
test('CSV debit/credit; quoted INR; unknown direction; payment and refund excluded',()=>{
 const out=parseCSV('Date,Description,Amount,Type\n2025-01-01,"SWIGGY, BANGALORE","1,250.55",DR\n2025-01-02,UPI PERSON,15,\n2025-01-03,SHOP REFUND,100,DR\n2025-01-04,SBI PAYMENT,900,CR\n2025-01-05,SAI TEA POINT,20,DR');
 assert.equal(out.entries.length,5);assert.equal(out.entries[0].amount,1250.55);assert.equal(out.entries[1].kind,'unknown');assert.equal(out.entries[2].kind,'nonexpense');assert.equal(out.entries[3].kind,'nonexpense');assert.equal(out.entries[4].category,'Tea & Snacks');assert.ok(canSave(out.entries[0]));assert.ok(!canSave(out.entries[1]));
});
test('CSV separate debit and credit columns; malformed is skipped',()=>{
 const out=parseCSV('Date,Narration,Debit,Credit\n01/02/2025,HPCL,500,\n02/02/2025,shop,,100\n31/02/2025,Bad date,50,\n03/02/2025,ambiguous,50,20');
 assert.equal(out.entries.length,2);assert.equal(out.entries[0].date,'2025-02-01');assert.equal(out.entries[1].kind,'nonexpense');assert.equal(out.skipped,2);
});
test('PDF extracts single amount lines only and marks unknown direction',()=>{
 const o=parsePDFLines(['Date Description Amount','01 Jan 2025 SAI TEA POINT 20.00 DR','02/01/2025 RAMESH KUMAR 15.00','03/01/2025 PAYMENT THANK YOU 1,000.00 CR','04/01/2025 WALLET 50.00 155.00','05/01/2025 06/01/2025 STORE 20.00','Total due 100.00']);
 assert.equal(o.entries.length,3);assert.equal(o.skipped,2);assert.equal(o.entries[1].kind,'unknown');assert.equal(o.entries[2].kind,'nonexpense');
});
test('mask identifiers and detect possible duplicate',()=>{
 assert.equal(redact('UPI ramesh@upi 1234567890'),'UPI [identifier] [number]');
 const e={date:'2025-01-01',amount:15,key:'upi ramesh'};
 assert.ok(similar(e,[{date:e.date,amount:15,description:'UPI RAMESH'}]));assert.ok(!similar(e,[{date:e.date,amount:16,description:'UPI RAMESH'}]));
});
test('CSV escaped quotes and line breaks',()=>assert.deepEqual(csvRows('A,B\n"hello, world","line\nsecond ""quoted"""'),[['A','B'],['hello, world','line\nsecond "quoted"']]));

import {isSliceLayout,parseSlicePages} from './statement.js';
test('Slice multiline sections, totals, unknown merchant, duplicate rows, GST exclusion',()=>{
 const pages=[
  ['Credit card statement','Statement summary','Spends ₹ 385 .00','Bank transfers ₹ 1,000 .00','Refunds & repayments ₹ 50 .00','Flat fee ₹ 5 .00'],
  ['Spends','Example Tea Point ₹ 15','E',"1 Oct '25 • UPI",'Example Tea Point ₹ 15','E',"1 Oct '25 • UPI",'Jio Prepaid ₹ 300','J',"4 Oct '25 • UPI",'Unknown Vendor… ₹ 55','U',"10 Oct ’25 • UPI"],
  ['Bank transfers','Bank transfer ₹ 1,000',"11 Oct '25"],
  ['Refunds & repayments','Repayment ₹ 50',"13 Oct '25"],
  ['GST details','IGST ₹ 5','Glossary']
 ];
 assert.ok(isSliceLayout(pages));
 const r=parseSlicePages(pages);
 assert.equal(r.entries.length,6);assert.equal(r.skipped,0);assert.ok(r.checks.every(c=>c.matched===true));
 assert.equal(r.entries.filter(e=>e.kind==='expense').length,4);
 assert.equal(r.entries[0].category,'Tea & Snacks');assert.equal(r.entries[2].category,'Recharge');
 assert.equal(r.entries[3].category,'');assert.equal(r.entries[3].key,'');
 assert.notEqual(r.entries[0].index,r.entries[1].index);assert.equal(r.entries[0].method,'Credit card via UPI');
 assert.equal(r.entries[4].kind,'nonexpense');assert.equal(r.entries[5].kind,'nonexpense');
});
test('Slice total mismatch and unfinished rows are flagged',()=>{
 const r=parseSlicePages([['Statement summary','Spends ₹ 50 .00'],['Spends','Example Shop ₹ 15',"1 Oct '25 • UPI",'Incomplete ₹ 35']]);
 assert.equal(r.skipped,1);assert.equal(r.checks[0].matched,false);assert.equal(r.checks[0].actual,15);
});
