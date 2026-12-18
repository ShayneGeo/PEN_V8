/* Emulated DOM smoke test: executes the standalone script, not a browser. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

function makeDOM(html){
 const nodes=new Map(),nav=[];
 const decode=s=>String(s??'').replaceAll('&quot;','"').replaceAll('&#39;',"'").replaceAll('&amp;','&').replaceAll('&lt;','<').replaceAll('&gt;','>');
 const attrs=s=>Object.fromEntries([...s.matchAll(/([\w-]+)(?:="([^"]*)"|='([^']*)'|=([^\s>]+))?/g)].map(m=>[m[1],decode(m[2]??m[3]??m[4]??'')]));
 function parseOpts(s){return [...s.matchAll(/<option\b([^>]*)>([\s\S]*?)<\/option>/gi)].map(m=>{let a=attrs(m[1]);return {value:a.value??decode(m[2]),textContent:decode(m[2]),selected:'selected'in a,disabled:'disabled'in a}})}
 class Node {
  constructor(tag='div',a={}){this.tagName=tag.toUpperCase();this.type=a.type||'';this._value=a.value||'';this.checked='checked'in a;this.hidden='hidden'in a;this.disabled='disabled'in a;this.classList={toggle(){}};this.style={};this.dataset={};for(let [k,v] of Object.entries(a))if(k.startsWith('data-'))this.dataset[k.slice(5).replace(/-([a-z])/g,(_,x)=>x.toUpperCase())]=v;this._html='';this.options=[];this.files=[];this.id=a.id||'';}
  set value(v){this._value=String(v??'')}
  get value(){return this._value}
  set innerHTML(s){this._html=String(s);this.children=[];if(this.tagName==='SELECT'){this.options=parseOpts(this._html);this.value=this.options.find(x=>x.selected)?.value??this.options[0]?.value??''}
   for(const m of this._html.matchAll(/<(input|button|select|output|tr)\b([^>]*)>/gi)){const a=attrs(m[2]);const n=new Node(m[1],a);this.children.push(n);if(a.id)nodes.set(a.id,n)}
  }
  get innerHTML(){return this._html}
  set textContent(s){this._text=String(s);this._html=''}
  get textContent(){return this._text??this._html.replace(/<[^>]*>/g,'')}
  get selectedOptions(){return this.options.filter(o=>o.value===this.value)}
  querySelectorAll(sel){
   if(sel==='input:checked')return(this.children||[]).filter(n=>n.tagName==='INPUT'&&n.checked);
   if(sel==='input')return(this.children||[]).filter(n=>n.tagName==='INPUT');
   let m=sel.match(/^\[data-([\w-]+)(?:="([^"]*)")?\]$/);if(m){let k=m[1].replace(/-([a-z])/g,(_,x)=>x.toUpperCase());return(this.children||[]).filter(n=>Object.hasOwn(n.dataset,k)&&(m[2]===undefined||n.dataset[k]===m[2]))}
   return [];
  }
  querySelector(sel){const m=sel.match(/^(?:option)?\[value="?([^"\]]+)"?\]$/);if(m)return this.options.find(o=>o.value===m[1])||null;return this.querySelectorAll(sel)[0]||null}
 }
 for(let m of html.matchAll(/<(\w+)\b([^>]*\bid="[^"]+"[^>]*)>/g)){let a=attrs(m[2]),n=new Node(m[1],a);nodes.set(a.id,n);if(m[1]==='select'){let tail=html.slice(m.index+m[0].length),end=tail.indexOf('</select>');n.innerHTML=tail.slice(0,end)}}
 for(const m of html.matchAll(/<button\b([^>]*data-tab="[^"]+"[^>]*)>/g))nav.push(new Node('button',attrs(m[1])));
 const document={getElementById:k=>nodes.get(k)||null,querySelectorAll:s=>s==='nav button'?nav:[],createElement:t=>new Node(t),body:{appendChild(){}}};
 return {document,nodes};
}
test('standalone startup, full-year vs season, combination, hourly extrema and matrix UI rendering',async()=>{
 const html=readFileSync(new URL('../OpenFD_V8_Standalone.html',import.meta.url),'utf8'),{document,nodes}=makeDOM(html),script=html.match(/<script>\s*([\s\S]*)<\/script>/)[1];
 const errors=[];const ctx=vm.createContext({document,window:{scrollTo(){}},console:{error:e=>errors.push(String(e)),log(){}},setTimeout,clearTimeout,URL,URLSearchParams,Blob,TextDecoder,TextEncoder,structuredClone,fetch:async()=>{throw Error('network intentionally blocked in smoke test')}});
 vm.runInContext(script,ctx);await new Promise(r=>setTimeout(r,25));
 assert.match(nodes.get('status').textContent,/Ready/);
 // Use a small in-memory QA fixture; not included as real input.
 vm.runInContext(`
 S.areas=E.normalizeGeo({type:'Feature',properties:{FDRA_Name:'QA'},geometry:{type:'Polygon',coordinates:[[[-106,39],[-104,39],[-104,41],[-106,41],[-106,39]]]}});
 S.area='QA';S.stations=[{station_id:'1',name:'Sanborn Park',lat:40,lon:-105}];S.selected={'1':1};
 $('start').value='2020-01-01';$('end').value='2023-12-31';$('seasonStart').value='05-01';$('seasonEnd').value='08-31';S.seasonManual=true;
 S.sources={fire:'QA',weather:'QA',heat:'QA'};S.eventCoverage={fire:{start:'2020-01-01',end:'2023-12-31',confirmed:true},heat:{start:'2020-01-01',end:'2023-12-31',confirmed:true}};
 S.weather=[];S.events=[];S.hourlyRecords=[];
 for(let y=2020;y<=2023;y++)for(let m of [1,6,7,12])for(let d=1;d<=10;d++){
  let date=y+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0'),v=m+d;
  S.weather.push({date,station_id:'1',values:{'ERC-Y':v,'BI-Y':v*2,'SC-Y':v*3,FM100:50-v,VPD:v/10}});
  if(m===6&&d%2===0)S.events.push({date,kind:'fire',lat:40,lon:-105,acres:200,frp:null,has209:false,general_cause:'Natural',specific_cause:'Lightning'});
  if(d%3===0)S.events.push({date,kind:'heat',lat:40,lon:-105,frp:v*10,acres:null});
  for(let h=0;h<24;h++)S.hourlyRecords.push({date,station_id:'1',hour:h,values:{'ERC-Y':v+h,'BI-Y':v*2+h,FM100:50-v+h/10,VPD:v/10+h/20}});
 }
 refresh();showTab(2);
 `,ctx);
 assert.match(nodes.get('ranking').innerHTML,/Full year/);assert.match(nodes.get('ranking').innerHTML,/Fire season/);assert.match(nodes.get('ranking').innerHTML,/ERC-Y/);
 assert.equal(vm.runInContext("R.datasets.full.rows.length",ctx),160);assert.equal(vm.runInContext("R.datasets.season.rows.length",ctx),80);
 vm.runInContext("S.combos={daily:{a:'ERC-Y',b:'SC-Y'}};applyCombined();$('breakPeriod').value='season';$('breakPeriod').onchange()",ctx);
 assert.match(nodes.get('combinedEvidence').innerHTML,/COMBINED:ERC-Y/);assert.match(nodes.get('breakIndex').textContent,/daily percentile index/);
 assert.match(nodes.get('thresholdTable').innerHTML,/Large fire days/);
 vm.runInContext("showTab(3);$('implementPeriod').value='season';$('implementPeriod').onchange()",ctx);
 assert.match(nodes.get('matrix').innerHTML,/Primary,0/);assert.match(nodes.get('matrix').innerHTML,/Secondary,0/);
 vm.runInContext("S.hourModels=['Y'];S.rawModels=['Y'];S.implementModel='Y';S.hourSignature=hourSignature();S.hourlyAnalysisReady=true;showTab(4)",ctx);
 assert.match(nodes.get('ranking').innerHTML,/ERC-Y-MIN/);assert.doesNotMatch(nodes.get('ranking').innerHTML,/HPCT/);assert.match(nodes.get('breakIndex').textContent,/hourly percentile index/);
 assert.match(nodes.get('hourFRP').innerHTML,/FRP capture/);
 vm.runInContext("$('frpVariable').value='BI-Y';$('crossTiming').value='early';$('crossSample').value='holdout';renderHourlyFRP()",ctx);
 assert.match(nodes.get('hourFRP').innerHTML,/BI-Y extrema/);assert.match(nodes.get('hourFRP').innerHTML,/Early hours crosswalk/);
 // V8 conditional analysis, references, transfer, archive scoping and project payload.
 vm.runInContext(`
 // Create small and large discovery days within the existing matched fire-day sample.
 for(const e of S.events)if(e.kind==='fire'&&+e.date.slice(-2)<6)e.acres=20;
 S.combos={};showTab(2);$('target').value='large';$('target').onchange();
 const fullRef=JSON.stringify(referenceFor(R.datasets.full,'ERC-Y').values),seasonRef=JSON.stringify(referenceFor(R.datasets.season,'ERC-Y').values);
 const allHold=R.datasets.full.hold,allRank=R.datasets.full.ranking.find(r=>r.k==='ERC-Y');
 $('analysisType').value='fire';$('analysisType').onchange();
 `,ctx);
 assert.equal(vm.runInContext("R.datasets.full.rows.length",ctx),20);
 assert.equal(vm.runInContext("R.datasets.season.rows.length",ctx),20);
 assert.equal(vm.runInContext("R.datasets.full.ranking.find(r=>r.k==='ERC-Y').p",ctx),12);
 assert.equal(vm.runInContext("R.datasets.full.ranking.find(r=>r.k==='ERC-Y').n",ctx),8);
 assert.equal(vm.runInContext("R.datasets.full.hold===allHold&&fullRef===JSON.stringify(referenceFor(R.datasets.full,'ERC-Y').values)&&seasonRef===JSON.stringify(referenceFor(R.datasets.season,'ERC-Y').values)",ctx),true);
 assert.equal(nodes.get('target').options.find(x=>x.value==='fire').disabled,true);
 assert.equal(nodes.get('rankingType').textContent,'Fire Days Only');assert.equal(nodes.get('breakType').textContent,'Fire Days Only');
 assert.equal((nodes.get('rocChart').innerHTML.match(/class="roc-panel"/g)||[]).length,2);
 assert.equal(nodes.get('plan').value,'Staffing');
 vm.runInContext(`
  S.indicator='ERC-Y';$('breakPeriod').value='season';$('breakPeriod').onchange();
  const bc=breakConfig(S.indicator);bc.b[0]=bc.b[1]-0.4;
  const custom=bc.b[0];renderBreaks();
  // Snapshot DOM serialization and download are mocked; real browser print is not exercised.
  staticHTML=node=>'<div>'+node.innerHTML+'</div>';
  saveArchive('break',true);showTab(3);
 `,ctx);
 assert.equal(nodes.get('implementAnalysisType').value,'fire');
 assert.equal(nodes.get('implementPeriod').value,'season');
 assert.equal(vm.runInContext("breakConfig(S.primary).b[0]===custom",ctx),true);
 assert.equal(vm.runInContext("R.back.every(r=>r.allFires>0)&&R.back.length===20",ctx),true);
 vm.runInContext("$('plan').value='Response';$('plan').onchange();saveArchive('decision',true)",ctx);
 assert.equal(nodes.get('responseReminder').hidden,false);
 assert.match(nodes.get('decisionArchiveList').innerHTML,/QA.*Fire Days Only/);
 vm.runInContext("let captured;download=(name,data)=>{captured={name,data}};$('save').onclick()",ctx);
 const saved=JSON.parse(vm.runInContext("captured.data",ctx));assert.equal(saved.version,8);assert.equal(saved.state.analysisType,'fire');assert.equal(saved.state.archives.break[0].fdra,'QA');assert.ok(saved.state.archives.break[0].breakpoints[0].cuts.length);assert.ok(saved.state.archives.decision[0].decision.matrix.length);
 vm.runInContext("$('implementAnalysisType').value='all';$('implementAnalysisType').onchange()",ctx);
 assert.equal(vm.runInContext("R.datasets.full.rows.length",ctx),160);
 assert.equal(nodes.get('responseReminder').hidden,false);
 assert.equal(nodes.get('target').options.find(x=>x.value==='fire').disabled,false);
 vm.runInContext("$('implementAnalysisType').value='fire';$('implementAnalysisType').onchange();showTab(4)",ctx);
 assert.equal(vm.runInContext("R.datasets.full.rows.length",ctx),20);
 const hrs=vm.runInContext("JSON.stringify(Array.from(referenceFor(R.datasets.full,'ERC-Y-MIN').values))",ctx);
 vm.runInContext("$('analysisType').value='all';$('analysisType').onchange()",ctx);
 assert.equal(vm.runInContext("R.datasets.full.rows.length",ctx),160);
 assert.equal(vm.runInContext("JSON.stringify(Array.from(referenceFor(R.datasets.full,'ERC-Y-MIN').values))",ctx),hrs);
 vm.runInContext("S.area='Different FDRA';updateArchiveControls()",ctx);
 assert.equal(nodes.get('decisionArchiveList').innerHTML,'No snapshots archived.');
 assert.equal(nodes.get('breakArchiveList').innerHTML,'No snapshots archived.');
 assert.equal(vm.runInContext("currentArchives('decision').length",ctx),0);
 assert.equal(vm.runInContext("S.archives.decision.length",ctx),1);
 vm.runInContext("S.area='QA';updateArchiveControls()",ctx);
 assert.equal(vm.runInContext("currentArchives('decision').length",ctx),1);
 assert.deepEqual(errors,[]);
});
