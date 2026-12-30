'use strict';
function examples(){
 const cases=[
 ['Northbay Atlas Trading Ltd','GB','临时换户','northbay', {changed:true,account:'agent',payee:'Harbour Example Ltd',rate:'80',note:'对方临时通知原账户停用，请求付款给另一家公司。'}],
 ['Maplecrest Demo Supply Inc','CA','已核实过往履约','maplecrest',{rate:'20',orders:'6',refs:'2',callback:true,note:'两家独立买家已确认交付，己方有六份签收凭证，财务已通过官方总机回拨。'}],
 ['Alpine Sample Technik GmbH','DE','高比例预付','alpine',{rate:'100',callback:true,refs:'2',note:'要求发货前支付全部货款，未约定第三方托管。'}],
 ['Meridian Example Pte Ltd','SG','名单同名','meridian',{rate:'25',note:'模拟名单中存在近似名称，需核对公司编号、注册地址和关联企业。'}],
 ['Portlight Demo Co Ltd','VN','资料不足','portlight',{web:'',email:'',reg:'',payee:'',rate:'',account:'',note:'仅收到报价单，尚未取得注册证明及收款人证明。'}]]
 return cases.map(([name,country,scene,slug,over],i)=>{
  const f={name,country,web:slug+'.example',email:'team@'+slug+'.example',reg:'DEMO-00'+(i+1),account:'corp',payee:name,orders:'0',refs:'0',online:false,...over}
  const r={same:f.name===f.payee,lists:['un','csl'].map(key=>({key,stale:false,hits:[],count:1,total:0,date:'模拟名单'})),gleif:{total:f.reg?1:0,records:f.reg?[{name,number:f.reg,country,status:'ACTIVE',leiStatus:'ISSUED',exact:true,regMatch:true,updated:'模拟日期'}]:[]},awards:{records:[],total:0}}
  if(i===3){r.lists[1].total=1;r.lists[1].hits.push({name:'Meridian Example Limited',mode:'模拟近似名',ref:'TEST-04',source:'虚构名单条目',who:'供应商',addr:''})}
  return {f,r,scene,demo:true}
 })
}
function loadExample(i){
 if(busy)return toast('请等待本次核验完成')
 if(!prior)prior={f:getForm(),report:current}
 const item=examples()[i]
 page('home');fill(item.f);render(item)
}
let sampleQuery=''
function showSamples(){
 const section=document.createElement('section')
 section.className='samples'
 const samples=examples()
 section.innerHTML='<div class="between"><div><h2>测试数据 <span class="badge blue">'+samples.length+' 条模拟记录</span></h2><p>虚构企业与模拟证据，仅供体验，不参与真实核验。</p></div><input id="searchSample" type="search" aria-label="搜索测试数据" placeholder="搜索企业、国家或场景"></div><div id="sampleRows"></div>'
 $('#history').append(section)
 $('#searchSample').value=sampleQuery
 function search(){
  sampleQuery=$('#searchSample').value
  const q=sampleQuery.toLowerCase().trim()
  $('#sampleRows').innerHTML=samples.map(({f,r,scene},i)=>{
   let v=analyze(f,r)
   if(![f.name,f.country,countries[f.country],scene,f.reg,f.note,v.title,v.reason].join(' ').toLowerCase().includes(q))return ''
   return '<article class="panel sheet"><div class="ico">'+icon(['bank','shield','card','scan','building'][i])+'</div><div><h3>'+esc(f.name)+'</h3><p>'+esc(countries[f.country]||f.country)+' · '+esc(scene)+' · '+(f.rate?'预付 '+f.rate+'%':'预付比例未知')+'</p></div><span class="badge '+v.tone+'">'+v.title+'</span><div class="actions"><button data-sample="'+i+'">查看示例 '+icon('arrow')+'</button></div></article>'
  }).join('')||'<div class="panel center">没有匹配的示例，请更换关键词。</div>'
  $$('[data-sample]').forEach(b=>b.onclick=()=>loadExample(Number(b.dataset.sample)))
 }
 $('#searchSample').oninput=search;search()
}
