import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../engine.js';
const rows=[
 {date:'2021-01-01',allFires:0,fires:0,large:0,unknown:0,ERC:90},
 {date:'2021-06-01',allFires:1,fires:1,large:0,unknown:0,ERC:10},
 {date:'2021-06-02',allFires:1,fires:1,large:1,unknown:0,ERC:20},
 {date:'2021-06-03',allFires:2,fires:0,large:0,unknown:0,ERC:15},
 {date:'2021-06-04',allFires:null,fires:null,large:null,unknown:null,ERC:30},
 {date:'2022-06-01',allFires:1,fires:1,large:0,unknown:1,ERC:5},
 {date:'2022-06-02',allFires:1,fires:1,large:1,unknown:0,ERC:22},
];
test('conditional analysis uses observed ignition days, independent of cause filtering and climate reference',()=>{
 const filtered=E.analysisRows(rows,'fire');
 assert.equal(filtered.length,5);assert.equal(E.analysisRows(rows,'all'),rows);
 assert.equal(filtered.some(r=>r.fires===0),true);
 const cfg={analysisType:'fire'},ref=E.refValues(rows,'ERC','2022').values;
 assert.deepEqual(ref,[10,15,20,30,90]);
 const rank=E.rank(filtered,'large',cfg,k=>k==='ERC','2022')[0];
 assert.deepEqual([rank.p,rank.n],[2,2]);
 assert.equal(rank.auc,1);
 assert.equal(E.target(rows[0],'large',cfg),null);
 assert.equal(E.target(rows[1],'fire',cfg),null);
 assert.equal(E.target(rows[5],'large',cfg),null);
});
test('date suggestions round to half-month and preserve calendar-year end',()=>{
 for(const [date,expected] of [['05-03','05-01'],['05-12','05-15'],['05-29','06-01'],['02-29','03-01'],['12-31','12-31']])assert.equal(E.roundSeasonDate(date),expected);
});
