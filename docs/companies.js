'use strict'
// Only lookup keys and navigation labels. All registry fields come from GLEIF.
const companies=[
 ['微软','MICROSOFT CORPORATION','US','INR2EJN1ERAN0W5ZP974'],
 ['苹果','Apple Inc.','US','HWUPKR0MPOU8FGXBT394'],
 ['西门子','Siemens Aktiengesellschaft','DE','W38RGI023J3WT1HWRP32'],
 ['施耐德电气','SCHNEIDER ELECTRIC SE','FR','969500A1YF1XUYYXS284'],
 ['联合利华','UNILEVER PLC','GB','549300MKFYEKVRWML317']
]
let companyQuery='', directoryRequest
function lookupCompany(name,country=''){
 if(busy)return toast('请等待本次核验完成')
 // Never carry another supplier's payment details or evidence into this report.
 fill({name,country,online:true})
 page('home')
 form.requestSubmit()
}
function showCompanies(){
 const section=document.createElement('section')
 section.className='companies'
 section.innerHTML='<div class="between"><div><h2>企业联网查询 <span class="badge blue">GLEIF</span></h2><p id="asOf" role="status"></p></div><button class="outline" id="reloadDirectory">'+icon('refresh')+'刷新登记</button></div>'+
 '<form id="findCompany"><input type="search" maxlength="150" required aria-label="搜索企业" placeholder="输入企业全称，或按中文名、国家、LEI 筛选下方企业"><button class="primary">'+icon('search')+'联网核验</button></form>'+
 '<p class="hint">核验时向 GLEIF 和 USAspending 查询企业登记及美国联邦采购合同。登记状态不能证明交易信誉。</p><div id="companyRows"></div>'
 $('#history').append(section)
 const input=section.querySelector('input'),rows=section.querySelector('#companyRows'),stamp=section.querySelector('#asOf'),refresh=section.querySelector('#reloadDirectory')
 input.value=companyQuery
 let directory=new Map(),state='loading'
 function search(){
  companyQuery=input.value
  const q=companyQuery.trim().toLowerCase()
  rows.innerHTML=companies.map(([zh,legal,code,lei],i)=>{
   const entry=directory.get(lei),e=entry?.entity, name=e?.legalName?.name||legal,country=e?.legalAddress?.country||code
   const region=countries[country]||country
   if(![zh,name,legal,country,region,lei,e?.registeredAs].join(' ').toLowerCase().includes(q))return ''
   const details=e?[region,e.legalAddress.city,'注册号 '+(e.registeredAs||'未公开'),'主体状态 '+(e.status==='ACTIVE'?'活跃':e.status||'未知'),'LEI 状态 '+(entry.registration?.status||'未知')].filter(Boolean).join(' · '):state==='loading'?'正在读取 GLEIF 登记…':state==='error'?'登记查询失败，请重试':'本次查询未返回该 LEI'
   return '<article class="panel sheet"><div class="ico">'+icon('building')+'</div><div><h3>'+esc(zh+' · '+name)+'</h3><p>'+esc(details)+'</p>'+link('https://api.gleif.org/api/v1/lei-records/'+lei,'GLEIF 原文 · '+lei)+'</div><div class="actions"><button data-lookup="'+i+'">联网核验 '+icon('arrow')+'</button></div></article>'
  }).join('')||'<div class="panel center">下方快捷列表无匹配项。输入合同上的完整企业名称后，点击“联网核验”查询公开数据库。</div>'
  section.querySelectorAll('[data-lookup]').forEach(b=>b.onclick=()=>run(companies[Number(b.dataset.lookup)]))
 }
 function run([zh,legal,code,lei]){
  const e=directory.get(lei)?.entity
  lookupCompany(e?.legalName?.name||legal,e?.legalAddress?.country||code)
 }
 input.oninput=search
 section.querySelector('form').onsubmit=e=>{
  e.preventDefault()
  const term=input.value.trim()
  if(!term)return
  const hit=companies.find(([zh,legal,code,lei])=>[zh,legal,lei].some(x=>x.toLowerCase()===term.toLowerCase()))
  hit?run(hit):lookupCompany(term)
 }
 async function load(){
  refresh.disabled=true
  state='loading';directory.clear();stamp.textContent='正在连接 GLEIF 全球法人识别编码数据库…';search()
  try{
   const params=new URLSearchParams({'filter[lei]':companies.map(v=>v[3]).join(',')})
   if(!directoryRequest)directoryRequest=fetchSource('https://api.gleif.org/api/v1/lei-records?'+params,{cache:'no-store'}).finally(()=>directoryRequest=null)
   const data=await directoryRequest
   directory=new Map(data.data.map(x=>[x.id,x.attributes]))
   const published=data.meta.goldenCopy.publishDate
   stamp.textContent='已返回 '+directory.size+' 家 · 查询时间 '+pretty(Date.now())+' · GLEIF 发布于 '+stampTime(published)
   state='ready'
  }catch{
   state='error';directory.clear()
   stamp.textContent='暂时无法连接 GLEIF，仅显示查询入口。请刷新登记或查看原文。'
  }finally{refresh.disabled=false;search()}
 }
 refresh.onclick=load
 load()
}
