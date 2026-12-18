import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as E from '../engine.js';
import * as A from '../acquire.js';
const read=n=>readFileSync(new URL('./fixtures/v6/'+n,import.meta.url),'utf8');
const st=['55205','55706','55808','55901','55902'].map(station_id=>({station_id}));
const c={start:'2012-01-01',end:'2026-12-31',monthStart:1,monthEnd:12,offset:-7,models:['Y'],observation:'extrema'};
test('Growth CSV in the reported field/date format accepts valid records and excludes null acreage',()=>{
 let raw=E.parseCSV(read('growth.csv')),g=E.fireRows(raw,'growth');assert.equal(raw.length,3);assert.equal(g.length,2);assert.equal(g[0].date,'2012-05-13');assert.equal(g.at(-1).date,'2026-06-27');assert.equal(g[0].personnel,56);assert.equal(g[0].management,'Type 3');
 assert.equal(E.date('2/29/2023'),'');assert.equal(E.date('2/29/2024'),'2024-02-29');assert.equal(E.date('2024-02-30'),'');
});
test('Native FEMS format matches all five station IDs and preserves midnight LST',()=>{
 const x=A.importHourlyCSV(read('DRCMID_FEMSHourly_exampledata.csv'),st,{...c,offset:-5});assert.equal(x.records.length,5);const first=x.records.find(r=>r.station_id==='55205');assert.equal(first.date,'2012-01-01');assert.equal(first.hour,0);assert.equal(first.values['ERC-Y'],18.17);assert.equal(first.values['BI-Y'],13.31);assert.equal(first.values.FM100,17.5);
 const utc=A.hourlyLocalStamp('2012-01-02T03:00:00Z',{offset:-7,nativeLST:true});assert.deepEqual(utc,{date:'2012-01-01',hour:20});
});
test('normalized upload still works, station and time filters apply',()=>{
 const x=A.importHourlyCSV('date,station_id,hour,ERC-Y,BI-Y\n1/1/2012,055205,0,3,4\n1/1/2012,11111,3,5,6\n2/1/2012,55205,4,5,6',st,{...c,monthEnd:1});assert.equal(x.records.length,1);assert.deepEqual(x.records[0].values,{'ERC-Y':3,'BI-Y':4});
});
test('daily-max crosswalk works for all models with no hourly data or holdout leakage',()=>{
 let a=[1,2,3].map((n,i)=>({date:(i<2?'2022':'2023')+'-01-0'+(i+1),station_id:'1',values:Object.fromEntries(A.DEFAULT.models.flatMap(m=>[['ERC-'+m,n],['BI-'+m,n],['SFDI-'+m,999]]))}));
 let x=E.dailyMaxSFDI(a,A.DEFAULT.models,'2023');for(let m of A.DEFAULT.models){assert.equal(x[0].values['SFDI-'+m],50);assert.equal(x[1].values['SFDI-'+m],100);assert.equal(x[2].values['SFDI-'+m],100);assert.equal(a[0].values['SFDI-'+m],999)}
 const short=E.dailyMaxSFDI(a,A.DEFAULT.models,'2022');assert.equal(short[0].values['SFDI-Y'],undefined);
});
test('daily summary parser prioritizes explicit max columns and handles duplicate rows',()=>{
 const x=A.feeRows('stationId,observationTime,fuelModelType,ERC,BI,ERCMax,BIMax\n55205,2012-01-01,Y,2,3,7,8\n55205,2012-01-01,Y,2,3,9,6','nfdr','Y',st,c.start,c.end);assert.deepEqual(x[0].values,{'ERC-Y':9,'BI-Y':8});
});
const rowsFor=u=>{const ids=new URL(u).searchParams.get('stationIds').split(',');return 'stationId,observationTime,fuelModelType,energyReleaseComponent,burningIndex\n'+ids.map(id=>id+',2012-01-01T07:00:00Z,Y,2,3').join('\n')};
test('retry transient failures and use split batches for FEMS size restrictions',async()=>{
 let calls=0,gets=async u=>{calls++;const ids=new URL(u).searchParams.get('stationIds');if(ids.includes(','))throw Error('HTTP 413');if(calls===4)throw Error('HTTP 503');return rowsFor(u)};
 const x=await A.loadHourlyRecords(st.slice(0,2),{...c,end:'2012-01-01',includeWeather:false},gets,()=>{},{sleep:async()=>{}});assert.equal(x.length,2);assert.ok(calls>=3);
});
test('resuming after a failure reuses successful months, does not synthesize missing observations',async()=>{
 let cache=new Map(),calls=[],fail=true;
 const gets=async u=>{const p=new URL(u).searchParams;let s=p.get('startDate');calls.push(s);if(s.startsWith('2012-01-31')&&fail)throw Error('network/CORS request failed');const month=s.startsWith('2012-01-31')?'02':'01';return rowsFor(u).replace('2012-01-01T','2012-'+month+'-01T')};
 const opt={cache,sleep:async()=>{}},config={...c,end:'2012-02-03',includeWeather:false};await assert.rejects(A.loadHourlyRecords(st.slice(0,1),config,gets,()=>{},opt),/Download paused/);assert.equal(cache.size,1);const count=calls.length;fail=false;
 const x=await A.loadHourlyRecords(st.slice(0,1),config,gets,()=>{},opt);assert.equal(x.length,2);assert.equal(calls.length,count+1);assert.deepEqual(x.map(r=>r.date),['2012-01-01','2012-02-01']);
});
test('streaming upload processes multiple batches, quoted fields and filtered rows',async()=>{
 let native=read('DRCMID_FEMSHourly_exampledata.csv').trim().split(/\r?\n/),blob=new Blob([native[0]+'\r\n'+Array.from({length:1001},()=>native.slice(1).join('\r\n')).join('\r\n')]);
 const x=await A.importHourlyFile(blob,st,c);assert.equal(x.records.length,5);assert.equal(x.inputRows,5005);assert.equal(x.records[0].hour,0);
});
