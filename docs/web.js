'use strict';
// GitHub Pages version. Remote requests only go to the two public data providers.
const staticSite=location.hostname!=='127.0.0.1'||location.port!=='8731'
const norm=s=>(s||'').normalize('NFKD').toLowerCase().replaceAll('&','and').replace(/[^a-z0-9\p{L}\p{N}]/gu,'')
const core=s=>norm(s.replace(/(?:[\s.,，()]+(?:co|ltd|limited|inc|llc|corp|corporation|plc|gmbh|pvt|ag|bv|sa|company|incorporated)\.?)+[. ,]*$|股份有限公司$|有限公司$/i,''))
const snapshots={}
const stampTime=t=>new Date(t).toISOString().slice(0,16).replace('T',' ')+' UTC'
function listState(k){
 const s=snapshots[k],age=s?Date.now()-Date.parse(s.updated):Infinity
 return {key:k,count:s?.rows.length||0,date:s?stampTime(s.updated):'',stale:age>259200000||age< -3600000}
}
async function fetchSource(url,init={},timeout=11000){
 for(let i=0;i<2;i++){
  try {
   let resp=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',...init,signal:AbortSignal.timeout(timeout)})
   if(!resp.ok){if(resp.status<500)break;throw Error('源暂不可用')}
   return await resp.json()
  }catch(e){if(i)throw e}
 }
 throw Error('源暂不可用')
}
async function loadSnapshots(){
 await Promise.all(['csl','un'].map(async key=>{
  if(snapshots[key])return
  try{
   const bundled=await fetchSource('./'+key+'.json',{},18000)
   if(bundled.rows.length>100)snapshots[key]=bundled
  }catch{}
  try{const saved=JSON.parse(localStorage.getItem('tg-index-'+key));if(saved?.rows?.length>100&&(!snapshots[key]||Date.parse(saved.updated)>Date.parse(snapshots[key].updated)))snapshots[key]=saved}catch{}
 }))
}
const listReady=staticSite?loadSnapshots():null
function listCheck(key,name,payee){
 const hits=new Map(), inputs=[[name,'供应商'],[payee,'收款方']].filter(([x])=>x).map(([x,who])=>[norm(x),core(x),who])
 for(const [n,aliases,source,ref] of snapshots[key]?.rows||[]){
  for(const raw of [n,...(aliases||'').split(';')]){
   if(!raw.trim())continue
   let t=norm(raw),b=core(raw.trim())
   for(const [term,base,who] of inputs){
    if(t&&t===term||b.length>=5&&b===base){
     const id=source+'#'+ref+'#'+n
     if(!hits.has(id)||t===term)hits.set(id,{name:n,source,ref,who,mode:t===term?'名称匹配':'去后缀相似',addr:''})
    }
   }
  }
 }
 return {...listState(key),hits:Array.from(hits.values()).slice(0,10),total:hits.size}
}
async function lookupLEI(f){
 const q=new URLSearchParams({'filter[entity.legalName]':f.name,'page[size]':'30'})
 if(f.country)q.set('filter[entity.legalAddress.country]',f.country)
 const p=await fetchSource('https://api.gleif.org/api/v1/lei-records?'+q.toString().replaceAll('+','%20'))
 let records=p.data.map(x=>{
  const a=x.attributes,e=a.entity,r=a.registration,loc=e.legalAddress,number=e.registeredAs||''
  const exact=[e.legalName,...(e.otherNames||[]),...(e.transliteratedOtherNames||[])].some(n=>norm(n.name)===norm(f.name))
  return {lei:x.id,name:e.legalName.name,number,country:loc.country,area:e.jurisdiction,city:loc.city,status:e.status,leiStatus:r.status,updated:r.lastUpdateDate.slice(0,10),exact,regMatch:!!(f.reg&&number&&norm(f.reg)===norm(number))}
 })
 records.sort((a,b)=>b.exact-a.exact||b.regMatch-a.regMatch)
 return {records:records.slice(0,6),total:p.meta.pagination.total,date:p.meta.goldenCopy.publishDate.slice(0,10)}
}
async function lookupDeals(f){
 const today=new Date().toISOString().slice(0,10),start=(Number(today.slice(0,4))-4)+'-01-01'
 const body={filters:{recipient_search_text:[f.name],award_type_codes:['A','B','C','D'],time_period:[{start_date:start,end_date:today}]},fields:['Award ID','Recipient Name','Start Date','End Date','Award Amount','Awarding Agency'],page:1,limit:25,sort:'Start Date',order:'desc',subawards:false}
 const p=await fetchSource('https://api.usaspending.gov/api/v2/search/spending_by_award/',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
 const rows=p.results.filter(x=>norm(x['Recipient Name'])===norm(f.name)&&x['Start Date']<=today&&x['Start Date']>=start)
 return {start,total:rows.length,records:rows.slice(0,5).map(x=>({id:x['Award ID'],name:x['Recipient Name'],start:x['Start Date'],agency:x['Awarding Agency'],amount:x['Award Amount'],url:'https://www.usaspending.gov/award/'+encodeURIComponent(x.generated_internal_id)}))}
}
async function publicCheck(f){
 const run=fn=>f.online?fn(f).catch(()=>({error:'数据源暂不可用，请稍后重试'})):{error:'本次未联网查询'}
 const [gleif,awards]=await Promise.all([run(lookupLEI),run(lookupDeals),listReady])
 return {gleif,awards,lists:['csl','un'].map(k=>listCheck(k,f.name,f.payee)),same:!!f.payee&&norm(f.name)===norm(f.payee),checked:new Date().toISOString()}
}
// Parse the official CSV with quoted multiline fields. Keep entity names, list and reference only.
function cslRows(text){
 let row=[],v='',quoted=false,header,rows=[]
 for(let i=0;i<=text.length;i++){
  const c=text[i]||'\n'
  if(c==='"'){
   if(quoted&&text[i+1]==='"'){v+='"';i++}else quoted=!quoted
  }else if(!quoted&&(c===','||c==='\n')){
   row.push(v);v=''
   if(c==='\n'){
    if(!header)header=Object.fromEntries(row.map((h,i)=>[h.trim(),i]))
    else if(row[header.name]&&!['Individual','Aircraft','Vessel'].includes(row[header.type]))rows.push([row[header.name],row[header.alt_names],row[header.source],row[header.entity_number]||row[header._id]])
    row=[]
   }
  }else if(c!=='\r')v+=c
 }
 if(quoted||rows.length<10000)throw Error('名单不完整')
 return rows
}
function rememberList(list){
 if(!Number.isFinite(Date.parse(list.updated))||Date.parse(list.updated)>Date.now()+3600000)throw Error('名单时间无效')
 if(snapshots[list.key]&&Date.parse(list.updated)<Date.parse(snapshots[list.key].updated))throw Error('该文件早于当前版本')
 snapshots[list.key]=list
 try{localStorage.setItem('tg-index-'+list.key,JSON.stringify(list));return '已更新此浏览器的名单'}catch{return '浏览器空间不足，仅本次打开期间有效'}
}
async function refreshUS(){
 const r=await fetch('https://data.trade.gov/downloadable_consolidated_screening_list/v1/consolidated.csv',{credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',signal:AbortSignal.timeout(65000)})
 if(!r.ok)throw Error('数据源连接失败')
 return rememberList({key:'csl',rows:cslRows(await r.text()),updated:r.headers.get('last-modified')||new Date().toISOString()})
}
async function importUN(file){
 if(!file||file.size>16000000)throw Error('请选取联合国原始 XML 文件')
 const xml=new DOMParser().parseFromString(await file.text(),'application/xml')
 const updated=xml.querySelector('CONSOLIDATED_LIST')?.getAttribute('dateGenerated')
 const rows=[...xml.querySelectorAll('ENTITIES > ENTITY')].map(node=>{
  const read=k=>node.querySelector(k)?.textContent||''
  return [read('FIRST_NAME'),[...node.querySelectorAll('ENTITY_ALIAS ALIAS_NAME, NAME_ORIGINAL_SCRIPT')].map(n=>n.textContent).join(';'),read('UN_LIST_TYPE'),read('REFERENCE_NUMBER')]
 })
 if(!updated||rows.length<100)throw Error('无法读取该文件，请下载完整的联合国综合名单 XML')
 return rememberList({key:'un',updated,rows})
}
