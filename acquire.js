import * as E from './engine.js';
import {FEE_STATIONS} from './station-catalog.js';
export const DEFAULT={start:'2015-01-01',end:'2024-12-31',buffer:40,models:['V','W','X','Y','Z'],observation:'daily'};
export const FOD='https://apps.fs.usda.gov/ArcX/rest/services/EDW/EDW_FireOccurrenceCurrentEdition_01/MapServer/0/query';
export const FEMS='https://fems.fs2c.usda.gov/api/ext-climatology/';
export const CATALOG_SOURCE='Bundled real FEE V7 station catalog (source archive 2026-12-08; not live station status)';
export function fingerprint(area){let h=2166136261;for(const c of JSON.stringify(area.geometry)){h=Math.imul(h^c.charCodeAt(0),16777619)}return (h>>>0).toString(16)}
export async function request(url,options={}){let r;try{const proxy=typeof location!=='undefined'&&['127.0.0.1','localhost'].includes(location.hostname)&&new URLSearchParams(location.search).get('penProxy')==='1';r=await fetch(proxy?'/api/fetch?url='+encodeURIComponent(url):url,{mode:'cors',credentials:'omit',...options,signal:AbortSignal.timeout(120000)})}catch(e){throw Error(`${new URL(url).hostname}: ${e.name==='TimeoutError'||e.name==='AbortError'?'request timeout':e.cause?.code||'network/CORS request failed'}`,{cause:e})}if(!r.ok)throw Error(`${new URL(url).hostname}: HTTP ${r.status}`);if(url.startsWith(FEMS))return await r.text();const j=await r.json();if(j.error)throw Error(j.error.message||JSON.stringify(j.error));return j}
export async function loadStations(catalog=FEE_STATIONS){const s=E.stationRows(catalog);if(!s.length)throw Error('FEE station catalog contains no valid stations');return s}
export function nearby(area,stations,buffer){const b=E.bounds([area]);return stations.filter(s=>s.lat>=b[1]-buffer/100&&s.lat<=b[3]+buffer/100&&s.lon>=b[0]-buffer/Math.max(1,100*Math.cos(s.lat*Math.PI/180))&&s.lon<=b[2]+buffer/Math.max(1,100*Math.cos(s.lat*Math.PI/180))).map(s=>({...s,distance:E.distance(area,s.lon,s.lat)})).filter(s=>s.distance<=buffer+1e-6).sort((a,b)=>a.distance-b.distance||a.name.localeCompare(b.name))}
// Mirrors FEE V7 browser-data.js urlFor() daily observed CSV requests.
export function feeURL(ids,kind,fuel,start,end){const p={stationIds:[...ids].sort().join(','),dataset:'observation',dataFormat:'csv',startDate:start,endDate:end};if(kind==='nfdr')p.fuelModels=fuel;return FEMS+(kind==='nfdr'?'download-nfdr-daily-summary/':'download-wx-daily-summary/')+'?'+new URLSearchParams(p)}
const norm=x=>String(x??'').toUpperCase().replace(/[^A-Z0-9]/g,'');
const nfFields={ERC:['ERCMax','MaxERC','ERC(Max)','EnergyReleaseComponentMax','MaxEnergyReleaseComponent','DailyMaxERC','ERC','EnergyReleaseComponent'],BI:['BIMax','MaxBI','BI(Max)','BurningIndexMax','MaxBurningIndex','DailyMaxBI','BI','BurningIndex'],IC:['IC','IgnitionComponent'],SC:['SC','SpreadComponent'],FM100:['100HrFM','hundredHR_TL_FuelMoisture'],FM1000:['1000HrFM','thousandHR_TL_FuelMoisture'],GSI:['GSI'],KBDI:['KBDI']};
const wxFields={TEMP:['TemperatureMax(F)'],TMIN:['TemperatureMin(F)'],RH:['RelativeHumidityMin(%)'],RHMAX:['RelativeHumidityMax(%)'],PRECIP:['Precipitation24hr(in)'],WIND:['WindSpeedMax(mph)'],GUST:['GustSpeedMax(mph)']};
export function feeRows(text,kind,fuel,stations,start,end){if(typeof text!=='string')throw Error('Expected FEMS CSV text');const rows=E.parseCSV(text);if(!rows.length)return [];const cols=Object.keys(rows[0]).map(norm);if(!cols.includes('STATIONID')&&!cols.includes('STATIONNAME'))throw Error('FEMS CSV missing station columns');if(kind==='nfdr'&&(!nfFields.ERC.some(x=>cols.includes(norm(x)))||!nfFields.BI.some(x=>cols.includes(norm(x)))))throw Error('FEMS CSV missing ERC/BI');if(kind==='weather'&&!Object.values(wxFields).flat().some(x=>cols.includes(norm(x))))throw Error('FEMS CSV missing recognized weather columns');const allowed=new Map(stations.map(s=>[E.id(s.station_id),s]));const out=new Map();for(const raw of rows){const r=Object.fromEntries(Object.entries(raw).map(([k,v])=>[norm(k),String(v??'').trim()]));const cell=(...ks)=>ks.map(k=>r[norm(k)]).find(v=>v!==undefined&&v!=='')||'';let id=E.id(cell('StationID').replace(/\.0$/,''));if(!id){let hits=stations.filter(s=>norm(s.name)===norm(cell('StationName')));if(hits.length===1)id=E.id(hits[0].station_id)}if(!allowed.has(id))continue;const typ=cell(kind==='nfdr'?'NFDRType':'ObservationType','DataType').toUpperCase();if(typ&&!['O','OBSERVED','OBSERVATION'].includes(typ))continue;const qa=cell(kind==='nfdr'?'NFDRQAFlag':'WeatherQAFlag','qualityCode');if(qa&&!['0','0.0'].includes(qa))continue;const fm=cell('FuelModelType','FuelModel').toUpperCase();const models=fuel?.split(',')||[];const model=fm||(models.length===1?models[0]:'');if(kind==='nfdr'&&!models.includes(model))continue;let stamp=cell(...(kind==='nfdr'?['ObservationTime','ObservationDateTime','Date']:['Date','ObservationTime']));stamp=stamp.replace(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/,(m,mo,da,y)=>`${y}-${mo.padStart(2,'0')}-${da.padStart(2,'0')}`);let d=E.date(stamp);if(!d||d<start||d>end)continue;const values={};for(const [k,names] of Object.entries(kind==='nfdr'?nfFields:wxFields)){const v=E.num(cell(...names));if(Number.isFinite(v)&&v>-9990&&(kind==='weather'&&['TEMP','TMIN'].includes(k)||v>=0))values[kind==='nfdr'&&['ERC','BI','SC','IC'].includes(k)?`${k}-${model}`:k]=v}if(kind==='nfdr'&&(!Number.isFinite(values['ERC-'+model])||!Number.isFinite(values['BI-'+model])))continue;if(!Object.keys(values).length)continue;const key=d+'|'+id;const old=out.get(key);if(kind==='nfdr'&&old)for(const k of Object.keys(values))if(/^(ERC|BI)-/.test(k)&&Number.isFinite(old.values[k]))values[k]=Math.max(values[k],old.values[k]);out.set(key,{date:d,station_id:id,values:{...old?.values,...values,...(kind==='weather'?E.surface(values.TEMP,values.RH,values.WIND):{})}});}return [...out.values()]}
export async function loadWeather(stations,c,get=request,progress=()=>{}){if(c.start<'2005-01-01')throw Error('FEE FEMS daily retrieval starts in 2005.');const all=new Map();async function download(group,kind,fuel,start,end){let url=feeURL(group.map(s=>s.station_id),kind,fuel,start,end);let text;try{text=await get(url)}catch(e){const span=(Date.parse(end)-Date.parse(start))/86400000+1;if(span<=366||!/HTTP (400|413|414|422|500|502|503|504)\b|abort|timeout/i.test(e.message))throw e;let records=[];for(let a=start;a<=end;){const b=[a.slice(0,4)+'-12-31',end].sort()[0];records.push(...await download(group,kind,fuel,a,b));a=new Date(Date.parse(b+'T00:00:00Z')+86400000).toISOString().slice(0,10)}return records}return feeRows(text,kind,fuel,group,start,end)}
for(let i=0;i<stations.length;i+=10){const group=stations.slice(i,i+10);const merge=records=>{for(const r of records){const k=r.date+'|'+r.station_id,old=all.get(k);all.set(k,{...r,values:{...old?.values,...r.values}})}};progress(`Retrieving FEMS NFDRS models ${c.models.join(', ')} for ${group.length} stations…`);let nf=[];try{nf=await download(group,'nfdr',c.models.join(','),c.start,c.end)}catch(e){if(c.models.length===1||!/HTTP (400|404|413|422)|missing ERC|missing station/i.test(e.message))throw e}for(let model of c.models){if(!nf.some(r=>Number.isFinite(r.values['ERC-'+model]))){progress(`Combined response lacks model ${model}; retrieving separately…`);let extra=await download(group,'nfdr',model,c.start,c.end);if(!extra.length)throw Error(`No valid FEMS NFDRS ${model} observations`);merge(extra)}}merge(nf);progress(`Retrieving FEMS daily weather for ${group.length} stations…`);const wx=await download(group,'weather',null,c.start,c.end);if(!wx.length)throw Error('FEMS returned no valid daily weather observations');merge(wx)}return [...all.values()].map(r=>({...r,values:E.sharedWeather(r.values)}))}
export async function loadFires(area,c,get=request,progress=()=>{}){if(c.start<'1992-01-01'||c.end>'2024-12-31'||c.start>c.end)throw Error('Automatic FPA-FOD coverage is 1992–2024. Choose dates within this interval.');const b=E.bounds([area]);const params={where:`discovery_date >= DATE '${c.start}' AND discovery_date < DATE '${new Date(Date.parse(c.end+'T00:00:00Z')+86400000).toISOString().slice(0,10)}'`,geometry:b.join(','),geometryType:'esriGeometryEnvelope',inSR:'4326',spatialRel:'esriSpatialRelIntersects',f:'json'};const q=async p=>get(FOD+'?'+new URLSearchParams(p));progress('Retrieving FPA-FOD fire occurrence IDs…');const ids=await q({...params,returnIdsOnly:'true',returnGeometry:'false'});if(!Array.isArray(ids.objectIds)||ids.exceededTransferLimit)throw Error('FOD did not return a complete object ID list');const unique=[...new Set(ids.objectIds)],rows=[];for(let i=0;i<unique.length;i+=150){progress(`Retrieving FPA-FOD records ${i+1}–${Math.min(i+150,unique.length)} of ${unique.length}…`);const batch=unique.slice(i,i+150);const j=await q({f:'json',objectIds:batch.join(','),outFields:'*',returnGeometry:'false'});if(!Array.isArray(j.features)||j.exceededTransferLimit)throw Error('Incomplete FOD response');const received=new Set(j.features.map(f=>f.attributes?.objectid));if(batch.some(id=>!received.has(id)))throw Error('FOD returned fewer records than requested');for(const f of j.features){const a=f.attributes;const d=typeof a.discovery_date==='number'?new Date(a.discovery_date).toISOString().slice(0,10):String(a.discovery_date).slice(0,10);if(!E.date(d)||!Number.isFinite(a.latitude)||!Number.isFinite(a.longitude)||a.fod_id==null)throw Error('Invalid FOD record');rows.push({...a,date:d,latitude:a.latitude,longitude:a.longitude,acres:a.fire_size,id:String(a.fod_id),general_cause:a.nwcg_cause_classification,specific_cause:a.nwcg_general_cause,FOD_ID:String(a.fod_id)})}}return E.fireRows(rows).filter(r=>E.contains(area,r.lon,r.lat)&&r.date>=c.start&&r.date<=c.end)}
export function recommend(area,stations,weather,c){let days=Math.round((Date.parse(c.end)-Date.parse(c.start))/86400000)+1;if(c.observation!=='daily'&&c.monthStart&&c.monthEnd){days=0;for(let t=Date.parse(c.start);t<=Date.parse(c.end);t+=86400000){let m=new Date(t).getUTCMonth()+1;if(c.monthStart<=c.monthEnd?m>=c.monthStart&&m<=c.monthEnd:m>=c.monthStart||m<=c.monthEnd)days++}}let counts=new Map();for(const r of weather)if(r.date>=c.start&&r.date<=c.end&&Number.isFinite(r.values['ERC-Y']))counts.set(r.station_id,(counts.get(r.station_id)||0)+1);let eligible=nearby(area,stations,c.buffer).filter(s=>(counts.get(s.station_id)||0)>=Math.max(30,days*.5));if(!eligible.length)throw Error('No nearby station has ERC-Y on at least half of the requested days. Choose a different period or buffer.');let inside=eligible.filter(s=>s.distance<.00001);let cl=E.climatology(weather,eligible,['ERC-Y','BI-Y','GSI','TEMP','PRECIP'],{...c,monthStart:1,monthEnd:12});let pool=(inside.length?inside:eligible).map(s=>eligible.indexOf(s));let medoid=pool.map(i=>({i,d:E.mean(pool.filter(j=>j!==i).map(j=>cl.matrix[i][j]).filter(Number.isFinite))})).sort((a,b)=>(Number.isFinite(a.d)?a.d:Infinity)-(Number.isFinite(b.d)?b.d:Infinity))[0].i;let ranked=eligible.map((s,i)=>({s,d:cl.matrix[medoid][i]})).filter(x=>Number.isFinite(x.d)).sort((a,b)=>a.d-b.d);let cutoff=E.quantile(ranked.map(x=>x.d),.5);let group=ranked.filter(x=>x.d<=cutoff).slice(0,10);if(!group.length)group=[{s:eligible[medoid]}];return Object.fromEntries(group.map(x=>[x.s.station_id,1]))}
export async function acquire(area,c={...DEFAULT},get=request,progress=()=>{}){if(c.start<'2005-01-01'||c.start>c.end)throw Error('FEMS retrieval starts in 2005.');progress('Loading real FEE station catalog…');const catalog=await loadStations(),stations=nearby(area,catalog,c.buffer).slice(0,10);if(!stations.length)throw Error('No RAWS candidates in the FDRA or buffer');const hourlyRecords=[];const weather=await (c.observation==='daily'?loadWeather(stations,c,get,progress):loadHourlyWeather(stations,c,get,progress,c.observation==='extrema'?r=>hourlyRecords.push(r):null));let events=[],fireError='';if(!c.skipFire&&c.start<='2024-12-31')try{events=await loadFires(area,{...c,end:[c.end,'2024-12-31'].sort()[0]},get,progress)}catch(e){fireError=e.message}let selected;try{selected=recommend(area,stations,weather,c)}catch{selected=Object.fromEntries(stations.filter(s=>weather.some(r=>r.station_id===s.station_id)).map(s=>[s.station_id,1]))}return {version:2,fireError,area:area.properties.name,geometry:fingerprint(area),config:c,retrieved:new Date().toISOString(),stations,weather,hourlyRecords,events,selected,sources:{stations:CATALOG_SOURCE+'; up to ten nearest',weather:`FEMS observed ${c.observation}; models ${c.models.join(', ')}; °F, RH %, mph; VPD kPa, surface HDWI hPa m/s`,...(!c.skipFire&&!fireError&&c.start<='2024-12-31'?{fire:'USFS FPA-FOD 7th edition (1992–2024); published archive, reported events only'}:{})}}}
// Hourly endpoint contract follows FEE V7 browser-data.js. Fixed local-standard offset, no browser timezone inference.
export function hourlyURL(ids,kind,models,start,end){const p={stationIds:ids.join(','),dataset:'observation',dataFormat:'csv',startDate:start+'T00:00:00Z',endDate:end+'T23:59:59Z'};if(kind==='nfdr'){p.fuelModels=models.join(',');p.dateTimeFormat='UTC'}else p.dataIncrement='hourly';return FEMS+(kind==='nfdr'?'download-nfdr':'download-weather')+'?'+new URLSearchParams(p)}
// FEMS LST exports retain a numeric UTC offset: use the timestamp's written local date/hour.
// UTC responses use the selected fixed LST offset. Never use browser time zone.
export function hourlyLocalStamp(stamp,c={}){
 const match=String(stamp).match(/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/i);
 if(!match||!E.date(match[1])||+match[2]>23||+match[3]>59||+(match[4]||0)>59)return null;
 const suffix=match[5]||'';
 if(suffix&&suffix.toUpperCase()!=='Z'&&!Number.isFinite(Date.parse(stamp)))return null;
 if((c.nativeLST&&suffix&&suffix.toUpperCase()!=='Z'&&!/^[+-]00:?00$/.test(suffix))||(!suffix&&c.nativeLST))return {date:match[1],hour:+match[2]};
 const ms=Date.parse(stamp+(suffix?'':'Z'));
 if(!Number.isFinite(ms))return null;
 const local=new Date(ms+(c.offset||0)*3600000).toISOString();
 return {date:local.slice(0,10),hour:+local.slice(11,13)};
}
export function hourlyRows(text,kind,stations,c){const out=new Map(),allowed=new Set(stations.map(s=>E.id(s.station_id)));for(const raw of (Array.isArray(text)?text:E.parseCSV(text))){const r=Object.fromEntries(Object.entries(raw).map(([k,v])=>[norm(k),String(v??'').trim()]));const cell=(...ks)=>ks.map(k=>r[norm(k)]).find(v=>v!==undefined&&v!=='')||'';let id=E.id(cell('StationID').replace(/\.0$/,''));if(!id){let hits=stations.filter(s=>norm(s.name)===norm(cell('StationName')));if(hits.length===1)id=E.id(hits[0].station_id)}if(!allowed.has(id))continue;let typ=cell('NFDRType','ObservationType','DataType').toUpperCase(),qa=cell('NFDRQAFlag','WeatherQAFlag','WxQAFlag','qualityCode');if(typ&&!['O','OBSERVED','OBSERVATION'].includes(typ)||qa&&!['0','0.0'].includes(qa))continue;let stamp=cell('ObservationTime','ObservationDateTime','DateTime','Timestamp','Date').replace(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/,(m,mo,da,y)=>`${y}-${mo.padStart(2,'0')}-${da.padStart(2,'0')}`).replace(' ','T');if(!/T\d\d:\d\d/.test(stamp))continue;let local=hourlyLocalStamp(stamp,c);if(!local)continue;let d=local.date,h=local.hour;if(d<c.start||d>c.end||c.observation==='hour'&&h!==c.hour)continue;let fm=cell('FuelModelType','FuelModel').toUpperCase(),v={};if(kind==='nfdr'){if(!c.models.includes(fm))continue;for(let [k,aliases] of Object.entries(nfFields)){let n=E.num(cell(...aliases));if(n>=0)v[['ERC','BI','SC','IC'].includes(k)?k+'-'+fm:k]=n}}else{for(let [k,aliases] of Object.entries({TEMP:['Temperature(F)','AirTemperature(F)','AirTemperature','Temperature'],RH:['RelativeHumidity(%)','RelativeHumidity','RH'],WIND:['WindSpeed(mph)','WindSpeed','Wind Speed (mph)'],GUST:['GustSpeed(mph)','WindGust(mph)','GustSpeed'],PRECIP:['Precipitation1hr(in)','Precipitation(in)','Precipitation1Hour(in)','Precipitation1hr','Precipitation']})){let n=E.num(cell(...aliases));if(Number.isFinite(n)&&n>-9990&&(k==='TEMP'||n>=0))v[k]=n}Object.assign(v,E.surface(v.TEMP,v.RH,v.WIND))}let key=d+'|'+id+'|'+h,old=out.get(key)||{date:d,station_id:id,hour:h,values:{}};Object.assign(old.values,v);out.set(key,old)}return [...out.values()]}
export async function loadHourlyWeather(stations,c,get=request,progress=()=>{},retain=null){let days=new Map();const plus=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);for(let a=c.start;a<=c.end;){let next=new Date(a.slice(0,7)+'-01T00:00:00Z');next.setUTCMonth(next.getUTCMonth()+1);let b=[plus(next.toISOString().slice(0,10),-1),c.end].sort()[0];let m=+a.slice(5,7);if(c.monthStart&&c.monthEnd&&!(c.monthStart<=c.monthEnd?m>=c.monthStart&&m<=c.monthEnd:m>=c.monthStart||m<=c.monthEnd)){a=plus(b,1);continue}for(let i=0;i<stations.length;i+=10){let group=stations.slice(i,i+10),hours=new Map();for(let kind of ['nfdr','weather']){progress(`Hourly ${kind}: ${a} to ${b}`);let raw=await get(hourlyURL(group.map(s=>s.station_id),kind,c.models,plus(a,-1),plus(b,1)));for(let r of hourlyRows(raw,kind,group,{...c,start:a,end:b})){let k=r.date+'|'+r.station_id+'|'+r.hour;hours.set(k,{...r,values:{...hours.get(k)?.values,...r.values}})}}let g=new Map();for(let r of hours.values()){if(retain)retain({...r,values:Object.fromEntries(Object.entries(r.values).filter(([k])=>/^(ERC|BI|IC|SC)-[VWXYZ]$|^(FM1000?|VPD|HDWI)$/.test(k)))});let k=r.date+'|'+r.station_id,old=g.get(k)||{date:r.date,station_id:r.station_id,vals:{}};for(let [v,n] of Object.entries(r.values))(old.vals[v]??=[]).push(n);g.set(k,old)}for(let [k,r] of g){let values={};for(let [v,ns] of Object.entries(r.vals)){if(c.observation==='hour')values[v]=ns[0];else if(ns.length===24){if(v==='PRECIP')values[v]=ns.reduce((a,b)=>a+b,0);else if(v==='RH'){values.RH=Math.min(...ns);values.RHMAX=Math.max(...ns)}else if(v==='TEMP'){values.TEMP=Math.max(...ns);values.TMIN=Math.min(...ns)}else {values[v]=Math.max(...ns);values[v+'-MIN']=Math.min(...ns)}}}days.set(k,{date:r.date,station_id:r.station_id,values})}}a=plus(b,1)}let result=[...days.values()].filter(r=>Object.keys(r.values).length);if(!result.length)throw Error('No valid hourly observations for selected time / coverage.');return result}

/* V6 imports native FEMS NFDR and weather CSVs, or PEN's normalized CSV. */
const hourKey=r=>r.date+'|'+r.station_id+'|'+r.hour;
const hourlyValue=k=>/^(ERC|BI|IC|SC)-[VWXYZ]$|^(FM1000?|VPD|HDWI)$/.test(k);
export function mergeHours(map,records){
 for(const r of records){const values=Object.fromEntries(Object.entries(r.values).filter(([k,v])=>hourlyValue(k)&&Number.isFinite(v)&&v>=0));if(!Object.keys(values).length)continue;const key=hourKey(r),old=map.get(key);if(old)Object.assign(old.values,values);else map.set(key,{date:r.date,station_id:r.station_id,hour:r.hour,values});}
 return map;
}
export function importHourlyCSV(text,stations,c){
 const input=E.parseCSV(text);
 if(!input.length)throw Error('The hourly CSV contains no data rows.');
 const headers=Object.keys(input[0]),h=new Set(headers.map(norm)),allowed=new Set(stations.map(s=>E.id(s.station_id)));
 const native=h.has('OBSERVATIONTIME')||h.has('OBSERVATIONDATETIME')||h.has('DATETIME')||h.has('TIMESTAMP');
 const nf=Object.values(nfFields).flat().some(k=>h.has(norm(k)))&&h.has('FUELMODELTYPE')||h.has('FUELMODEL');
 const wx=['Temperature(F)','AirTemperature(F)','AirTemperature','Temperature','RelativeHumidity(%)','RelativeHumidity','RH','WindSpeed(mph)'].some(k=>h.has(norm(k)));
 const out=new Map();
 if(native&&(nf||wx)){
  // Pass already-parsed rows, avoiding a second full CSV object allocation.
  for(const kind of [...(nf?['nfdr']:[]),...(wx?['weather']:[])])mergeHours(out,hourlyRows(input,kind,stations,{...c,models:DEFAULT.models,observation:'extrema',nativeLST:true}));
 }else if(h.has('DATE')&&h.has('STATIONID')&&h.has('HOUR')){
  for(const raw of input){const r=Object.fromEntries(Object.entries(raw).map(([k,v])=>[norm(k),v]));const d=E.date(r.DATE),id=E.id(String(r.STATIONID??'').replace(/\.0$/,'')),hour=E.num(r.HOUR);if(!d||!allowed.has(id)||!Number.isInteger(hour)||hour<0||hour>23||d<c.start||d>c.end)continue;const values={};for(const [key,v] of Object.entries(raw)){const k=key.trim().toUpperCase().replace('_','-'),n=E.num(v);if(hourlyValue(k)&&Number.isFinite(n)&&n>=0)values[k]=n}mergeHours(out,[{date:d,station_id:id,hour,values}]);}
 }else throw Error('Unrecognized hourly CSV headers. Use native FEMS stationId, observationTime, fuelModelType, energyReleaseComponent, burningIndex (or a FEMS weather export), or PEN date, station_id, hour, ERC-Y, BI-Y. Found: '+headers.slice(0,12).join(', '));
 const records=[...out.values()].filter(r=>{const m=+r.date.slice(5,7);return !c.monthStart||!c.monthEnd||(c.monthStart<=c.monthEnd?m>=c.monthStart&&m<=c.monthEnd:m>=c.monthStart||m<=c.monthEnd)});
 if(!records.length&&!c.allowEmpty)throw Error('Recognized CSV but no eligible hourly values. Check selected station IDs, date/month range, observed records and QA flags. First columns: '+headers.slice(0,6).join(', '));
 return {records,inputRows:input.length,format:native?'native FEMS':'PEN normalized'};
}
/* Large native exports are parsed in bounded batches rather than as one giant CSV object array. */
export async function importHourlyFile(file,stations,c,progress=()=>{}){
 if(!file.stream||typeof TextDecoderStream==='undefined')return importHourlyCSV(await file.text(),stations,c);
 const reader=file.stream().pipeThrough(new TextDecoderStream()).getReader(),map=new Map();
 let header='',line='',quote=false,batch=[],inputRows=0,format='';
 const flush=()=>{if(!batch.length)return;const x=importHourlyCSV(header+'\n'+batch.join('\n'),stations,{...c,allowEmpty:true});inputRows+=x.inputRows;format=x.format;mergeHours(map,x.records);batch=[];progress('Imported '+inputRows.toLocaleString()+' CSV rows…')};
 const finishLine=()=>{if(!line.trim()){line='';return}if(!header)header=line.replace(/^\uFEFF/,'');else{batch.push(line);if(batch.length>=5000)flush()}line=''};
 try{while(true){const {value,done}=await reader.read();if(done)break;for(const ch of value){if(ch==='"')quote=!quote;if((ch==='\n'||ch==='\r')&&!quote)finishLine();else line+=ch}}if(quote)throw Error('Unclosed CSV quotation');finishLine();flush()}
 finally{reader.releaseLock()}
 if(!inputRows)throw Error('The hourly CSV contains no data rows.');
 if(!map.size)throw Error('Recognized CSV but no eligible hourly values. Check selected station IDs, date/month range, observed records and QA flags.');
 return {records:[...map.values()],inputRows,format};
}
const plus=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
const transient=e=>/HTTP (408|425|429|500|502|503|504)\b|timeout|abort|network|fetch failed|failed to fetch|offline|CORS|empty CSV response/i.test(e.message);
const splittable=e=>/HTTP (400|413|414|422|500|502|503|504)\b|timeout|expected .* fields|CSV missing|unrecognized hourly response/i.test(e.message);
function hourlyResponse(raw,kind){
 if(typeof raw!=='string')throw Error('Unrecognized hourly response: not CSV');
 const header=raw.replace(/^\uFEFF/,'').split(/\r?\n/,1)[0];
 if(!header.trim())throw Error('Unrecognized hourly response: empty CSV response');
 const cols=header.split(',').map(norm);
 if(!cols.some(k=>k==='STATIONID'||k==='STATIONNAME')||!cols.some(k=>['OBSERVATIONTIME','OBSERVATIONDATETIME','DATETIME','TIMESTAMP','DATE'].includes(k)))throw Error('Unrecognized hourly response: CSV missing station or timestamp columns');
 if(kind==='nfdr'&&!nfFields.ERC.some(x=>cols.includes(norm(x)))&&!nfFields.BI.some(x=>cols.includes(norm(x))))throw Error('Unrecognized hourly response: CSV missing ERC/BI columns');
 if(kind==='weather'&&!cols.some(k=>['TEMPERATUREF','AIRTEMPERATUREF','AIRTEMPERATURE','TEMPERATURE','RELATIVEHUMIDITY','RH'].includes(k)))throw Error('Unrecognized hourly response: CSV missing weather columns');
 return raw;
}
/* Sequential bounded requests: retry transient HTTP/network failures, split oversized
   batches, and cache successful chunks for a same-session resume. Never synthesize hours. */
export async function loadHourlyRecords(stations,c,get=request,progress=()=>{},options={}){
 const cache=options.cache||new Map(),sleep=options.sleep||((ms)=>new Promise(resolve=>setTimeout(resolve,ms)));
 const kinds=c.includeWeather===false?['nfdr']:['nfdr','weather'],models=c.models,output=new Map(),jobs=[];
 for(let a=c.start;a<=c.end;){let next=new Date(a.slice(0,7)+'-01T00:00:00Z');next.setUTCMonth(next.getUTCMonth()+1);let b=[plus(next.toISOString().slice(0,10),-1),c.end].sort()[0],m=+a.slice(5,7);
  if(!c.monthStart||!c.monthEnd||(c.monthStart<=c.monthEnd?m>=c.monthStart&&m<=c.monthEnd:m>=c.monthStart||m<=c.monthEnd))for(let i=0;i<stations.length;i+=5)for(const kind of kinds)jobs.push({group:stations.slice(i,i+5),kind,a,b});
  a=plus(b,1);
 }
 async function download(group,kind,a,b,label){
  const url=hourlyURL(group.map(s=>s.station_id),kind,models,plus(a,-1),plus(b,1));
  const key=JSON.stringify([url,a,b,c.offset,kind]);if(cache.has(key))return cache.get(key);
  let err;
  for(let attempt=0;attempt<3;attempt++){
   try{if(attempt)progress(label+'; retry '+attempt+' of 2');const raw=hourlyResponse(await get(url),kind);const rows=raw.length?hourlyRows(raw,kind,group,{...c,observation:'extrema',start:a,end:b}):[];for(const r of rows)for(const k of Object.keys(r.values))if(!hourlyValue(k))delete r.values[k];const valid=rows.filter(r=>Object.keys(r.values).length);cache.set(key,valid);return valid}
   catch(e){err=e;if(!transient(e)||attempt===2)break;await sleep(1000*2**attempt)}
  }
  if(splittable(err)){
   progress(label+'; splitting failed request');
   if(group.length>1){const mid=Math.ceil(group.length/2),left=await download(group.slice(0,mid),kind,a,b,label),right=await download(group.slice(mid),kind,a,b,label);return left.concat(right)}
   const span=Math.round((Date.parse(b)-Date.parse(a))/86400000)+1;
   if(span>7){const mid=plus(a,Math.floor(span/2)-1),left=await download(group,kind,a,mid,label),right=await download(group,kind,plus(mid,1),b,label);return left.concat(right)}
  }
  throw Error(kind+' '+a+' to '+b+' (stations '+group.map(s=>s.station_id).join(', ')+'): '+err.message,{cause:err});
 }
 for(const [i,j] of jobs.entries()){
  const label='Hourly '+(i+1)+' / '+jobs.length+' '+j.kind+': '+j.a+' to '+j.b+'; '+j.group.length+' stations';
  progress(label);
  try{mergeHours(output,await download(j.group,j.kind,j.a,j.b,label))}
  catch(e){throw Error('Download paused at batch '+(i+1)+' of '+jobs.length+'. '+e.message+'. Click Retrieve again with the same settings to resume cached successful requests, or import a FEMS CSV.')}
 }
 if(!output.size)throw Error('No valid hourly observations returned. Verify FEMS access, station IDs, dates and QA.');
 return [...output.values()];
}

/* BLM polygons are queried by the FDRA envelope, not by individual occurrence
   coordinates. No private fire occurrence records are sent to the service. */
export const SMA='https://gis.blm.gov/arcgis/rest/services/lands/BLM_Natl_SMA_LimitedScale/MapServer/1/query';
export async function loadSurfacePolygons(area,get=request,progress=()=>{}){
 const b=E.bounds([area]),q=p=>get(SMA+'?'+new URLSearchParams(p));
 const ids=await q({f:'json',where:'1=1',geometry:b.join(','),geometryType:'esriGeometryEnvelope',inSR:'4326',spatialRel:'esriSpatialRelIntersects',returnIdsOnly:'true'});
 if(!Array.isArray(ids.objectIds)||ids.exceededTransferLimit)throw Error('BLM did not return a complete polygon ID list.');
 const list=[...new Set(ids.objectIds)],features=[];
 for(let i=0;i<list.length;i+=50){
  const batch=list.slice(i,i+50);
  progress('Loading BLM surface management polygons '+(i+1)+'–'+Math.min(i+50,list.length)+' / '+list.length+'…');
  const x=await q({f:'geojson',objectIds:batch.join(','),outFields:'OBJECTID,ADMIN_AGENCY_CODE,ADMIN_UNIT_NAME',returnGeometry:'true',outSR:'4326'});
  if(!Array.isArray(x.features)||x.exceededTransferLimit||x.features.length!==batch.length)throw Error('BLM polygon response incomplete; no partial classification applied.');
  const seen=new Set(x.features.map(f=>String(f.properties?.OBJECTID??f.properties?.objectid??f.id)));
  if(batch.some(id=>!seen.has(String(id)))||x.features.some(f=>!E.polys(f.geometry).length))throw Error('BLM returned missing IDs or nonpolygon geometry.');
  features.push(...x.features);
 }
 return features;
}
