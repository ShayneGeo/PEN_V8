import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../engine.js';
import * as A from '../acquire.js';
const poly=(x0,y0,x1,y1,props={})=>({type:'Feature',properties:props,geometry:{type:'Polygon',coordinates:[[[x0,y0],[x1,y0],[x1,y1],[x0,y1],[x0,y0]]]}});
const area=poly(-106,39,-104,41);
const config={start:'2020-01-01',end:'2023-12-31',monthStart:1,monthEnd:12,coverage:0,reportCoverage:true,large:100,multi:2,growth:100,detections:10,frp:100};

test('inferred full reporting years preserve gaps and append old FOD support',()=>{
 const a=E.uploadCoverage([{date:'2020-07-04'},{date:'2022-01-03'}]);
 assert.deepEqual(a,{start:'2020-01-01',end:'2022-12-31',years:['2020','2022'],confirmed:true});
 assert.equal(E.covered(a,'2020-01-01'),true);assert.equal(E.covered(a,'2022-12-31'),true);assert.equal(E.covered(a,'2021-07-01'),false);
 const b=E.uploadCoverage([{date:'2026-05-05'}],{start:'2018-01-01',end:'2024-12-31',confirmed:true});
 assert.equal(E.covered(b,'2018-01-01'),true);assert.equal(E.covered(b,'2024-12-31'),true);assert.equal(E.covered(b,'2025-01-01'),false);assert.equal(E.covered(b,'2026-12-31'),true);
});
test('coverage checkbox can disable inferred coverage',()=>{const c=E.uploadCoverage([{date:'2022-05-03'}]);c.confirmed=false;assert.equal(E.covered(c,'2022-05-03'),false)});
test('season suggestion is first and last strictly above half annual maximum',()=>{
 const map=new Map([['01-01',{days:10,fireDays:2}],['05-03',{days:10,fireDays:3}],['07-09',{days:10,fireDays:4}],['08-15',{days:10,fireDays:3}],['10-31',{days:10,fireDays:2}]]);
 assert.deepEqual(E.seasonSuggestion(map),{start:'05-03',end:'08-15',max:.4,threshold:.2});
 assert.equal(E.seasonSuggestion(new Map([['01-01',{days:5,fireDays:0}]])),null);
 assert.equal(E.inSeason('2022-05-03','05-03','08-15'),true);assert.equal(E.inSeason('2022-08-16','05-03','08-15'),false);
 assert.equal(E.inSeason('2022-01-15','11-01','03-31'),true);assert.equal(E.inSeason('2022-07-01','11-01','03-31'),false);assert.equal(E.validMonthDay('02-29'),true);assert.equal(E.validMonthDay('02-30'),false);
});
test('seasonal rank has different denominators and shared holdout; no future-year development values',()=>{
 const rows=[{date:'2020-01-01',fires:0,X:0},{date:'2020-06-01',fires:1,X:2},{date:'2021-06-02',fires:0,X:1},{date:'2022-01-01',fires:0,X:0},{date:'2022-06-01',fires:1,X:3}];
 const all=E.rank(rows,'fire',config,k=>k==='X','2022')[0],season=E.rank(rows.filter(r=>E.inSeason(r.date,'05-01','09-30')),'fire',config,k=>k==='X','2022')[0];
 assert.deepEqual([all.p,all.n,season.p,season.n],[2,3,2,1]);assert.equal(all.hold,season.hold);assert.equal(all.auc,1);assert.equal(season.auc,1);
 assert.deepEqual(E.refValues(rows,'X','2022').values,[0,1,2]);
});
test('daily percentile grid matches FEE probability increments and uses raw ascending quantiles',()=>{
 const grid=E.percentileGrid();assert.equal(grid.length,127);assert.equal(grid[0],.01);assert.equal(grid[96],.97);assert.equal(grid[97],.971);assert.equal(grid.at(-1),1);assert.equal(new Set(grid).size,127);
 const a=E.quantileTable({ERC:[0,100],FM100:[10,20]});assert.equal(a[0].ERC,1);assert.equal(a.at(-1).FM100,20);
});
test('season-specific quantile remapping and holdout isolation',()=>{
 const rows=[{date:'2021-01-01',ERC:2},{date:'2021-06-01',ERC:30},{date:'2021-07-01',ERC:50},{date:'2022-06-01',ERC:999}];
 const full=E.refValues(rows,'ERC','2022'),season=E.refValues(rows.filter(r=>E.inSeason(r.date,'05-01','09-30')),'ERC','2022');
 assert.equal(E.sortedQuantile(full.values,.5),30);assert.equal(E.sortedQuantile(season.values,.5),40);assert.equal(E.refValues(rows,'ERC','2021').fallback,true);
});
test('combined indicator uses development risk percentile mean and rejects missing constituents',()=>{
 const rows=[{date:'2020-05-01',ERC:10,FM100:40},{date:'2020-05-02',ERC:20,FM100:20},{date:'2021-05-01',ERC:999,FM100:1},{date:'2021-05-02',ERC:10}];
 const a=E.combinedScore(rows,rows,'ERC','FM100','2021');assert.equal(a.rows[0][a.key],50);assert.equal(a.rows[1][a.key],100);assert.equal(a.rows[2][a.key],100);assert.ok(Number.isNaN(a.rows[3][a.key]));
 const b=E.combinedScore(rows.map(r=>r.date.startsWith('2021')?{...r,ERC:0}:r),rows,'ERC','FM100','2021');assert.equal(a.rows[0][a.key],b.rows[0][b.key]);assert.equal(E.combinedScore(rows,rows,'ERC','ERC','2021'),null);
});
test('hourly percentile index uses equal-weight area-hours, separate from daily extrema, excludes holdout',()=>{
 const rows=[];for(let date of ['2020-01-01','2020-06-01','2021-06-01'])for(let hour=0;hour<24;hour++)for(let station_id of ['a','b'])rows.push({date,hour,station_id,values:{'ERC-Y':hour+(station_id==='b'?10:0)+(date.includes('-06-')?20:0)+(date.startsWith('2021')?1000:0),'BI-Y':hour+1,FM100:24-hour,VPD:hour/10}});
 let c=E.hourlyIndexCollector('2020-01-01','2021-12-31','2021'),ext=E.hourlyExtrema(rows,['Y'],'2021',6,c.add),refs=c.finish();
 assert.equal(refs['ERC-Y'].length,48);assert.equal(refs['ERC-Y'][0],5);assert.equal(refs['ERC-Y'].at(-1),48);
 assert.equal(ext.find(r=>r.date==='2021-06-01').values['ERC-Y-MAX'],1043);
 let sc=E.hourlyIndexCollector('2020-01-01','2021-12-31','2021');E.hourlyExtrema(rows.filter(r=>E.inSeason(r.date,'05-01','09-30')),['Y'],'2021',6,sc.add);let sr=sc.finish();assert.equal(sr['ERC-Y'][0],25);assert.equal(sr['ERC-Y'].length,24);
 assert.ok(E.displayCandidate('ERC-Y-MIN',true));assert.ok(!E.displayCandidate('ERC-Y-MIN-HPCT',true));assert.ok(!E.displayCandidate('VPD-EARLYMIN',true));
 assert.ok(ext[0].values['VPD-EARLYMAX']>=0);assert.ok(ext[0].values['FM100-EARLYMAX-HPCT']>0);
});
test('breakpoint activity includes six counts and shares with unknowns retained',()=>{
 const rows=[{date:'2022-01-01',fires:1,allFires:1,large:1,acres:200,growth:50,detections:1,frp:10,unknown:0,missingFRP:0,x:1},{date:'2022-01-02',fires:1,allFires:1,large:0,acres:5,growth:150,detections:3,frp:90,unknown:0,missingFRP:0,x:2},{date:'2022-01-03',fires:null,allFires:null,growth:null,detections:null,x:3}];
 const s=E.summaries(rows,r=>r.x-1,3,'fire',config);
 assert.equal(s.rows[0].dayShare,100/3);assert.equal(s.rows[0].eventShare,50);assert.equal(s.rows[0].fireShare,50);assert.equal(s.rows[0].largeShare,100);assert.equal(s.rows[0].growthShare,25);assert.equal(s.rows[0].detectionShare,25);assert.equal(s.rows[0].frpShare,10);assert.equal(s.rows[2].largeShare,null);
});
test('BLM intersection distinguishes unique, overlapping and unmatched records including holes',()=>{
 const f=poly(0,0,2,2,{ADMIN_AGENCY_CODE:'USFS'}),g=poly(1,0,3,2,{ADMIN_AGENCY_CODE:'BLM'});f.geometry.coordinates.push([[.2,.2],[.4,.2],[.4,.4],[.2,.4],[.2,.2]]);
 const points=[{lon:.5,lat:.5},{lon:1.5,lat:.5},{lon:2.5,lat:.5},{lon:.3,lat:.3},{lon:4,lat:4}];
 const result=E.surfaceOwnership(points,[f,g]);assert.deepEqual([...result.values()],['USFS','Multiple agencies (overlap)','BLM','Unmatched / unknown','Unmatched / unknown']);
});
test('BLM acquisition uses bounding box and complete IDs, rejects incomplete responses',async()=>{
 const requests=[];const mock=async url=>{requests.push(new URL(url));return url.includes('returnIdsOnly')?{objectIds:[1,2]}:{features:[poly(-106,39,-105,40,{OBJECTID:1,ADMIN_AGENCY_CODE:'BLM'}),poly(-105,40,-104,41,{OBJECTID:2,ADMIN_AGENCY_CODE:'USFS'})]}};
 const out=await A.loadSurfacePolygons(area,mock);assert.equal(out.length,2);assert.equal(requests[0].searchParams.get('geometry'),'-106,39,-104,41');assert.equal(requests[1].searchParams.get('outSR'),'4326');assert.equal(requests[1].searchParams.get('objectIds'),'1,2');
 await assert.rejects(A.loadSurfacePolygons(area,async u=>u.includes('returnIdsOnly')?{objectIds:[1,2]}:{features:[out[0]]}),/incomplete/);
});
