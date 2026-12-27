import test from 'node:test';
import assert from 'node:assert/strict';
import {validEntry,report,rangeFor} from './domain.js';
test('validates entries',()=>{const e={date:'2025-01-01',amount:'150.25',category:'Food'};assert.ok(validEntry(e));assert.ok(!validEntry({...e,amount:-10}));assert.ok(!validEntry({...e,date:'2025-02-30'}));assert.ok(!validEntry({...e,amount:1.234}));});
test('dates respect Monday and month starts',()=>{assert.deepEqual(rangeFor('week','2026-12-27'),{start:'2026-12-21',end:'2026-12-27'});assert.equal(rangeFor('month','2026-12-27').start,'2026-12-01')});
test('reports total cents and excludes out-of-range entries',()=>{const r=report([{date:'2026-12-01',amount:'250.10',category:'Food'},{date:'2026-12-02',amount:'100.20',category:'Travel'},{date:'2026-11-30',amount:'99',category:'Other'}],rangeFor('month','2026-12-27'));assert.equal(r.total,350.30);assert.equal(r.filtered.length,2);assert.equal(r.top.name,'Food')});
