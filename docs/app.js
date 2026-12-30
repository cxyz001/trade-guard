'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)]
const paths={
scan:'M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m13-5v3a2 2 0 0 1-2 2h-3M7 12l3 3 7-7',
history:'M3 5v5h5M3.4 10a9 9 0 1 1 .6 6m8-9v5l3 2',
layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9 9a3 3 0 1 1 5 2q-2 1-2 3m0 3h.01',
info:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 16v-5m0-4h.01',
doc:'M5 3h10l4 4v14H5zM14 3v5h5M9 12h6m-6 4h4',
arrow:'M4 12h16m-6-6 6 6-6 6',down:'M6 9l6 6 6-6',plus:'M12 4v16m-8-8h16',
building:'M2 21h20M4 21V4l11-2v19m0-13 5 2v11M8 7h3m-3 4h3m-3 4h3m-2 6v-3',
reset:'M4 4v6h6M4 10a8.5 8.5 0 1 1 .8 6',card:'M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM2 9h20M6 15h4',
lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3m-4 5v2',
search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0m-2 5 6 6',
shield:'M12 2 3.5 6v5q0 7 8.5 11 8.5-4 8.5-11V6zM8.5 12l2.5 2.5 5-5',
world:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M2 12h20M12 2c-6 5-6 15 0 20 6-5 6-15 0-20',
bank:'M2 9l10-6 10 6zM5 12v6m5-6v6m4-6v6m5-6v6M2 21h20',
chart:'M3 3v18h18M7 16v-4m5 4V7m5 9V3',
bulb:'M9 17c0-3-4-3-4-8a7 7 0 0 1 14 0c0 5-4 5-4 8zM10 21h4',
out:'M14 4h6v6m0-6L10 14m0-9H4v15h15v-6',x:'M6 6l12 12m0-12L6 18',
save:'M5 3h14v18l-7-5-7 5z',print:'M6 9V3h12v6M6 17H3V9h18v8h-3m-12-3h12v7H6z',
refresh:'M3 5v5h5M3 10a9 9 0 0 1 16-4m2 13v-5h-5m5 0a9 9 0 0 1-16 4'}
const icon=(id,cls='')=>'<svg aria-hidden="true" class="'+cls+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[id]+'"/></svg>'
$$('[data-i]').forEach(t=>t.outerHTML=icon(t.dataset.i))
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
const link=(url,text)=>url.startsWith('https://')?'<a rel="noopener noreferrer" target="_blank" href="'+esc(url)+'">'+esc(text)+icon('out')+'</a>':''
const field=$('#form').elements, form=$('#form'), storeKey='tradeguard-saved-v1'
const gleifSite='https://search.gleif.org/', csSite='https://www.trade.gov/consolidated-screening-list', unSite='https://main.un.org/securitycouncil/en/content/un-sc-consolidated-list', usSite='https://www.usaspending.gov/', tradeSite='https://www.importyeti.com/'
const labels={un:'联合国安理会综合名单',csl:'美国商务部综合筛查名单'}
let current=null, countries={},busy=false,info={},timer,prior=null
const base=[
 ['building','企业注册与身份','比对企业法定名称、注册地、注册号及存续状态','查询全球法人识别编码基金会（GLEIF）登记数据。并非每家企业都有 LEI，未找到时需查注册地官方登记簿。'],
 ['shield','制裁与限制名单','筛查联合国及美国商务部公开名单','使用本地名单比对供应商和收款方名称、别名及部分去后缀名称。同名须结合地址、编号和持股关系人工核实。'],
 ['chart','交易与履约记录','检索公开采购合同，核对过往履约与买家反馈','检索美国联邦采购合同。私人订单和违约记录通常不公开，可在左侧补充验收凭证和买家回访结果。'],
 ['world','官网与邮箱','检查业务邮箱是否与官网域名一致','仅比较域名，无法确认域名实际所有人或邮箱是否遭冒用。请通过独立渠道确认联系方式。'],
 ['bank','收款与预付风险','核对收款户名、账户类型及预付款比例','户名由你填写，系统无法读取银行账户资料。付款前应通过独立来源取得的电话回拨，并由两人复核付款信息。']]
const regSites={GB:['https://find-and-update.company-information.service.gov.uk/search/companies?q=','英国 Companies House'],CN:['https://www.gsxt.gov.cn/','国家企业信用信息公示系统'],HK:['https://www.e-services.cr.gov.hk/','香港公司注册处'],DE:['https://www.handelsregister.de/','德国商业登记'],FR:['https://annuaire-entreprises.data.gouv.fr/rechercher?terme=','法国企业名录'],AU:['https://abr.business.gov.au/','澳大利亚 ABN'],IN:['https://www.mca.gov.in/','印度公司事务部'],SG:['https://www.bizfile.gov.sg/','新加坡 ACRA'],CA:['https://ised-isde.canada.ca/cc/lgcy/fdrlCrpSrch.html','加拿大联邦企业登记'],US:['https://www.nass.org/business-services/corporate-registration','美国各州企业登记入口'],NZ:['https://companies-register.companiesoffice.govt.nz/','新西兰公司登记'],NL:['https://www.kvk.nl/zoeken/','荷兰 KVK'],IT:['https://www.registroimprese.it/','意大利企业登记'],JP:['https://www.houjin-bangou.nta.go.jp/en/','日本法人编号'],VN:['https://dangkykinhdoanh.gov.vn/','越南企业登记']}
function toast(s){clearTimeout(timer);$('#toast').textContent=s;$('#toast').hidden=false;timer=setTimeout(()=>$('#toast').hidden=true,4000)}
function modal(title,body){$('#dtitle').textContent=title;$('#dbody').innerHTML=body;$('#dialog').showModal()}
$('#close').onclick=()=>$('#dialog').close()
const privacy='<p>开启联网时，企业全称及注册地用于 GLEIF 查询，美国 USAspending 仅收到企业全称。其余输入在本机处理，不需要银行账号。关闭联网后，只运行本地名单和表单比对。</p><p>报告默认不保存。手动保存后，所有表单内容及查询结果以明文存放在当前浏览器，请避免使用公用电脑。外部链接在新窗口打开。</p>'
$('#privacy').onclick=()=>modal('查询与隐私',privacy)
$('#help').onclick=()=>modal('使用指南','<strong>1　用合同原文查询</strong><p>首选完整法定名称，补充注册地和当地注册号。若查不到，尝试企业登记所用语言和曾用名，并查看当地官方记录。</p><strong>2　独立核实履约与收款</strong><p>确认合同、发票及收款主体。通过官方总机核实账户，向两家独立买家确认交付、退款和纠纷。请勿只使用卖家提供的号码。</p><strong>3　理解评估结果</strong><p>名单候选、主体异常、个人代收、突然换户或未决纠纷触发暂停。高额预付、资料不符等触发加强核验。身份、名单、付款及独立履约证据不完整时保留待核实结论。50% 为本工具提醒线，并非行业标准。不会给出违约概率或自动批准付款。</p>'+privacy)
function showRows(rows){
 $('#checks').innerHTML=rows.map(([status,cls,desc,detail],i)=>'<details class="row"><summary><span class="ico">'+icon(base[i][0])+'</span><div class="description"><strong>'+base[i][1]+'</strong><p>'+esc(desc)+'</p></div><span class="badge '+cls+'">'+esc(status)+'</span>'+icon('down')+'</summary><div class="detail">'+detail+'</div></details>').join('')
 $('#expand').textContent='全部展开'
 $$('.row').forEach(d=>d.ontoggle=()=>$('#expand').textContent=$$('.row').every(v=>v.open)?'全部收起':'全部展开')
}
$('#expand').onclick=()=>{let open=!$$('.row').every(d=>d.open);$$('.row').forEach(d=>d.open=open)}
function idle(loading=false){
 current=null;$('#hero').className=''
 $('#hero').innerHTML='<div class="intro"><div class="eyebrow">'+icon('scan')+' 风险评估报告</div><h3>'+(loading?'正在核验供应商…':'等待核验')+'</h3><p>'+(loading?'正在比对企业登记、公开合同和限制名单，请稍候。':'填写供应商信息后，即可查看风险提示与付款建议。')+'</p></div>'
 showRows(base.map(a=>[loading?'核验中':'待核验',loading?'blue':'',a[2],a[3]]))
 $('#advice').innerHTML='<div class="notice">'+icon('bulb')+'<div><strong>付款前提醒</strong><br>首次合作建议先小额试单，优先选择信用证或受监管的资金托管。遇到临时更换收款账户，请暂停付款并独立回拨确认。</div></div>'
}
function domain(v){try{let u=new URL(v.includes('://')?v:'https://'+v);return u.hostname.replace(/^www\./,'').replace(/\.$/,'')}catch{return ''}}
function analyze(f,r){
 let rows=[],stop=[],warn=[],missing=[],todo=[],g=r.gleif,a=r.awards
 let same=(g.records||[]).filter(x=>x.exact),selected=same.filter(x=>x.regMatch),h=selected.length===1?selected[0]:same.length===1?same[0]:null
 let mismatch=h&&f.reg&&h.number&&!h.regMatch, inactive=h&&h.status==='INACTIVE', match=h&&h.regMatch&&f.country===h.country&&h.status==='ACTIVE'&&h.leiStatus==='ISSUED'
 if(inactive)stop.push('同名企业登记为非活跃')
 else if(mismatch)warn.push('企业注册号不一致')
 else if(!match)missing.push('完整企业身份')
 if(!match)todo.push('查阅当地企业登记簿，核实注册号、存续状态、地址与签约授权。')
 let site=regSites[f.country], local=site?link(site[0]+(site[0].endsWith('=')?encodeURIComponent(f.name):''),site[1]):link('https://opencorporates.com/','OpenCorporates 企业检索')
 let gt=g.error||(!h?(same.length?'多条同名记录，需核对注册号':g.total?'仅找到近似名称，需核实登记主体':'未检索到同名 LEI，需查当地登记簿'):inactive?'同名主体状态为 INACTIVE':mismatch?'同名企业的注册号与输入不一致':match?'名称、注册地、注册号匹配，主体处于活跃状态':'找到同名记录，注册信息或 LEI 状态仍需确认')
 let records=(g.records||[]).map(x=>'<article><b>'+esc(x.name)+'</b> · '+(x.exact?'同名或别名':'近似名称')+'<p>'+esc([countries[x.country]||x.country,x.area,x.city].filter(Boolean).join(' / '))+'　注册号 '+esc(x.number||'未公开')+'</p>主体 '+esc(x.status)+'　LEI '+esc(x.leiStatus)+'　更新 '+esc(x.updated)+'<br>'+(x.lei?link('https://search.gleif.org/#/record/'+encodeURIComponent(x.lei),x.lei):'演示登记 · 虚构数据')+'</article>').join('')
 rows.push([inactive?'暂停':match?'已匹配':mismatch?'不一致':'待核实',inactive?'bad':match?'good':'warn',gt,records+'<p>'+esc(g.date?'GLEIF 数据日期 '+g.date+' · 最多取前 30 条，比对后展示 6 条。':'')+'缺少 LEI 不代表企业不存在。注册号须与相同登记机关的编号比对。</p>'+local+link(gleifSite,'GLEIF 查询')])
 let stale=r.lists.some(x=>x.stale), hits=r.lists.reduce((s,l)=>s+l.total,0)
 if(hits){stop.push('限制名单出现同名或近似记录');todo.push('暂停付款，核对名单条目、主体地址和实际控制人，交由合规人员判断。')}
 if(stale){missing.push('有效期内的名单');todo.push('在数据来源页更新名单，重新核验。')}
 let listHTML=r.lists.map(x=>'<article><b>'+labels[x.key]+'</b> · '+esc(x.date||'无本地名单')+(x.stale?' · 需更新':'')+'<p>'+x.count.toLocaleString()+' 条记录 · '+(x.count?x.total+' 条候选':'未核验')+'</p>'+x.hits.map(y=>'<p>'+esc(y.who+' · '+y.mode+' · '+y.name)+'<br>'+esc(y.source+' / '+y.ref+' '+y.addr)+'</p>').join('')+link(x.key==='csl'?csSite:unSite,'核对原始名单')+'</article>').join('')
 rows.push([hits?'疑似命中':stale?'待更新':'未命中',hits?'bad':stale?'warn':'good',hits?'发现 '+hits+' 条候选，须人工排除同名':stale?'名单缺失或超过 72 小时，请先更新':'所查名称在两份名单中未匹配到候选记录',listHTML+'名称比对包含别名及部分去后缀匹配，不能排除拼写差异、控股关系或其他司法辖区的限制。'])
 let proof=Number(f.orders)>0||Number(f.refs)>=2
 if(f.dispute){stop.push('有未解决的交易纠纷');todo.push('联系原买家核实纠纷解决情况，未解决前不要预付。')}
 if(a.error&&f.online)missing.push('公开合同查询')
 if(!proof){missing.push('独立履约证据');todo.push('要求提供近期提单、验收资料，独立联系至少两位买家核实交付与退款情况。')}
 let deals=(a.records||[]).map(x=>'<article>'+link(x.url,x.id)+' '+esc(x.name)+'<p>'+esc(x.start+' · '+x.agency)+' '+(x.amount==null?'':esc(Number(x.amount).toLocaleString('en-US',{style:'currency',currency:'USD'})))+'</p></article>').join('')
 let trades=a.error|| (a.total?'检索到 '+a.total+' 份同名美国联邦合同':'所查美国联邦合同中未见同名记录')
 rows.push([f.dispute?'有纠纷':proof?'已补充':a.total?'有线索':'待补证',f.dispute?'bad':proof||a.total?'blue':'warn',f.dispute?'已填报未解决的交付或退款纠纷':trades+'，'+(proof?'有自填履约证据':'履约信誉待核实'),'<p>自填验收订单 '+esc(f.orders||'未填')+' · 独立回访买家 '+esc(f.refs||'未填')+'</p>'+(f.note?'<p>备注　'+esc(f.note)+'</p>':'')+deals+'<p>'+esc(a.start?'从 '+a.start+' 至查询日，检索最新 25 条结果，展示最多 5 条同名记录。':'')+'公开合同仅为同名交易线索，不能证明是同一企业或已按期交货。可用 ImportYeti 人工查询美国海运提单。</p>'+link(usSite,'美国联邦采购')+link(tradeSite,'ImportYeti 海运记录')])
 let w=domain(f.web),e=domain(f.email.split('@')[1]||''),free=['gmail.com','hotmail.com','outlook.com','yahoo.com','qq.com','163.com','126.com','icloud.com','proton.me','foxmail.com'].includes(e)
 let aligns=w&&e&&(e===w||e.endsWith('.'+w))&&!free
 if(free||w&&e&&!aligns){warn.push(free?'使用公共邮箱':'官网与邮箱域名不一致');todo.push('从独立登记渠道查找公司官网，用官方总机核实业务员身份。')}
 else if(!aligns)missing.push('官网与邮箱')
 rows.push([aligns?'域名相符':free?'公共邮箱':w&&e?'不一致':'待补充',aligns?'good':'warn',aligns?'业务邮箱与所填官网域名相符':free?'使用公共邮箱，无法据此确认企业身份':w&&e?'邮箱与所填官网域名不匹配':'需提供企业官网和业务邮箱','<p>官网域名　'+esc(w||'未提供')+'<br>邮箱域名　'+esc(e||'未提供')+'</p>'+base[3][3]+'<br>'+link('https://lookup.icann.org/','ICANN 域名登记查询')])
 let danger=[],caution=[],open=[],safe=f.account==='escrow'
 if(f.changed)danger.push('临时更换账户')
 if(f.account==='personal')danger.push('个人账户收款')
 if(f.payee&&!r.same&&!safe)danger.push('收款户名与合同方不同')
 if(f.account==='agent')caution.push('第三方代收')
 if(f.rate!==''&&+f.rate>=50&&!safe)caution.push('预付比例达到或超过 50%')
 if(!f.payee||!f.account||f.rate===''||!f.callback)open.push('待补全收款资料或确认回拨')
 if(safe)open.push('托管资质与放款条款')
 stop.push(...danger);warn.push(...caution);missing.push(...open)
 if(danger.length||caution.length||open.length)todo.push(safe?'向监管机构核实托管资质，书面约定验收、放款与争议条款。':'通过独立总机复核银行出具的户名和账户证明，优先协商分段验收付款或受监管托管。')
 let at={'':'未确定',corp:'企业对公账户',personal:'个人账户',agent:'第三方代收',escrow:'受监管交易托管'}
 rows.push([danger.length?'暂停':caution.length?'需关注':open.length?'待核实':'已比对',danger.length?'bad':caution.length||open.length?'warn':'good',[...danger,...caution,...open].join('；')||'户名文本一致，已填报回拨确认','<p>收款户名　'+esc(f.payee||'未填写')+' · '+esc(at[f.account])+'<br>预付比例　'+esc(f.rate===''?'未填':f.rate+'%')+' · '+(f.callback?'自报已回拨':'未确认回拨')+'</p>'+base[4][3]])
 let title=stop.length?'高风险信号 · 暂停付款':warn.length?'需加强核验':missing.length?'信息不足 · 暂缓预付':'未发现明显异常'
 let reason=stop.length?stop.join('、'):warn.length?warn.join('、'):missing.length?'仍需核实'+missing.join('、'):'所查信息未见明显冲突，仍须审查交易条款和资金保障。'
 let tone=stop.length?'bad':warn.length||missing.length?'warn':'good'
 if(!todo.length)todo.push('付款前再次核对合同、收款证明及放款条件，首次合作建议小额试单。')
 return {rows,title,reason,tone,todo}
}

const pretty=d=>new Date(d).toLocaleString('zh-CN',{hour12:false})
function getForm(){
 let f={}
 form.querySelectorAll('[name]').forEach(t=>f[t.name]=t.type==='checkbox'?t.checked:t.value.trim())
 return f
}
function fill(f){form.reset();form.querySelectorAll('[name]').forEach(t=>{if(t.name in f){if(t.type==='checkbox')t.checked=f[t.name];else t.value=f[t.name]}});$('#extras').open=!!(f.note||f.refs||f.orders||f.changed||f.dispute||f.callback)}
const startBtn=$('#start'), example=$('#example')
function render(report){
 let {f,r,demo}=report
 current=report
 let v=analyze(f,r)
 $('#hero').className='done'
 $('#hero').innerHTML='<div class="between"><div class="eyebrow">'+icon('doc')+(demo?'示例报告 · 虚构数据':report.saved?'历史报告 · 非实时':'本次核验报告')+'</div><div class="actions">'+(demo?'<button id="backDemo">退出示例</button>':(report.saved?'':'<button id="save">'+icon('save')+'保存记录</button>')+'<button id="print">'+icon('print')+'打印 / PDF</button>')+'</div></div><h3><span class="'+v.tone+'">'+v.title+'</span> '+esc(f.name)+'</h3><p>'+esc(v.reason)+'</p><small>'+esc(countries[f.country]||'注册地未填')+' · '+(demo?'仅供演示，不代表真实查询结果':pretty(r.checked)+' · '+(f.online?'已请求联网查询':'仅本地核验'))+'</small><p class="printOnly">注册号 '+esc(f.reg||'未提供')+' · 官网 '+esc(f.web||'未提供')+' · 邮箱 '+esc(f.email||'未提供')+'</p>'
 showRows(v.rows)
 $('#advice').innerHTML='<div class="notice">'+icon('bulb')+'<div><strong>付款前建议</strong><ol>'+v.todo.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ol>核验仅作辅助判断，不能保证对方履约或替代合规审查。</div></div>'
 if(demo){$('#backDemo').onclick=exitDemo;example.innerHTML=icon('x')+'退出示例';$('#fields').disabled=true;startBtn.textContent='示例模式 · 请先退出'}
 else{
 if($('#save'))$('#save').onclick=saveReport
 $('#print').onclick=()=>window.print()
 }
 let first=v.rows.findIndex(row=>row[1]==='bad')
 if(first>=0)$$('.row')[first].open=true
 if(innerWidth<=860)$('#results').scrollIntoView()
}
function exitDemo(){
 if(!prior)return
 let p=prior;prior=null;$('#fields').disabled=false;example.innerHTML=icon('doc')+'查看示例报告'+icon('arrow')
 startBtn.innerHTML=icon('search')+'开始核验';fill(p.f);p.report?render(p.report):idle()
}
example.onclick=()=>prior?exitDemo():loadExample(0)
function reset(){form.reset();$('#extras').open=false;idle()}
$('#resetForm').onclick=reset
form.addEventListener('input',()=>{if(current)idle()})
$('#same').onclick=()=>{field.namedItem('payee').value=field.namedItem('name').value.trim();idle()}
async function request(path,data){
 if(path==='/countries.json')path='./countries.json'
 if(staticSite&&path==='/api/check')return publicCheck(data)
 if(staticSite&&path==='/api/status'){await listReady;return {lists:['csl','un'].map(listState)}}
 let res=await fetch(path,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})
 if(!res.ok)throw Error('查询失败，请检查输入或重新启动本地服务')
 return res.json()
}
form.onsubmit=async e=>{
 e.preventDefault()
 if(busy||prior)return
 let f=getForm()
 if(f.name.replace(/[^\p{L}\p{N}]/gu,'').length<2)return toast('请输入完整的企业注册名称')
 if(f.web&&(!domain(f.web).includes('.')||f.web.includes('@')||(/:\/\//.test(f.web)&&!/^https?:\/\//i.test(f.web))))return toast('请输入正确的官网域名，例如 example.com')
 busy=true;$('#fields').disabled=true;example.disabled=true;idle(true)
 startBtn.innerHTML=icon('refresh','spinning')+'正在核验…'
 try{
 let r=await request('/api/check',{name:f.name,reg:f.reg,payee:f.payee,country:f.country,online:f.online})
 render({f,r})
 }catch(err){idle();toast('无法完成核验，请确认本地服务已启动并检查输入。')}
 finally{busy=false;$('#fields').disabled=false;example.disabled=false;startBtn.innerHTML=icon('search')+'开始核验'}
}
const saved=()=>{try{return JSON.parse(localStorage.getItem(storeKey)||'[]')}catch{return []}}
function saveReport(){
 try{let all=saved();if(all.length>=100)return toast('已保存 100 条，请先删除不需要的记录')
 localStorage.setItem(storeKey,JSON.stringify([{...current,saved:true},...all]));render({...current,saved:true});toast('报告已保存到本机浏览器')}
 catch{toast('保存失败，请检查浏览器存储空间或权限')}
}
function historyPage(){
 let arr=saved()
 $('#history').innerHTML='<div class="title"><div><h1>核验记录</h1><p>本人已保存 '+arr.length+' 条 · 仅保存在当前浏览器。下方测试数据可随时查看。</p></div></div>'+(arr.length?arr.map(({f,r},i)=>{let v=analyze(f,r);return '<article class="panel sheet"><div class="ico">'+icon('doc')+'</div><div><h3>'+esc(f.name)+'</h3><p>'+esc(countries[f.country]||'注册地未填')+' · '+pretty(r.checked)+'</p></div><span class="badge '+v.tone+'">'+v.title+'</span><div class="actions"><button data-open="'+i+'">查看报告</button><button class="del" data-delete="'+i+'">删除</button></div></article>'}).join(''):'<div class="panel center"><h2>暂无已保存的核验报告</h2><p>完成一次核验后，点击报告上的“保存记录”。</p><button class="primary" id="toHome">去核验</button></div>')
 showSamples()
 if($('#toHome'))$('#toHome').onclick=()=>page('home')
 $$('[data-open]').forEach(b=>b.onclick=()=>{
 if(busy)return toast('请等待当前核验完成')
 exitDemo();let item=arr[b.dataset.open];fill(item.f);page('home');render(item)
 })
 $$('[data-delete]').forEach(b=>b.onclick=()=>{let i=+b.dataset.delete;if(confirm('确定删除本地记录“'+arr[i].f.name+'”？')){let [removed]=arr.splice(i,1);localStorage.setItem(storeKey,JSON.stringify(arr));if(current?.r.checked===removed.r.checked)idle();historyPage()}})
}
async function status(){
 try{info=await request('/api/status');$('#health').innerHTML=staticSite?'<b></b>网页版 · 本机处理':'<b></b>本地服务正常';$('#health').className='up'}
 catch{info={};$('#health').className='';$('#health').innerHTML='<b></b>服务未连接'}
}
function sourcesPage(){
 $('#sources').innerHTML='<div class="title"><div><h1>数据来源</h1><p>企业登记和合同按次联网检索。两份名单在本机筛查，建议每次付款前更新。</p></div><button id="refresh" class="primary">'+icon('refresh')+'更新本地名单</button></div>'+
 [['building','GLEIF 全球法人识别编码','通过企业全称和注册地获取公开 LEI 记录。当地注册号在本机比对，覆盖范围限有 LEI 的企业。',gleifSite],['chart','USAspending 美国联邦采购合同','按收款企业名称检索已授予的采购合同，不含全部商业往来，无法证明发货或收款。',usSite],
 ...Object.keys(labels).map(k=>{let l=info.lists?.find(x=>x.key===k);return ['shield',labels[k],l?.count?'源文件日期 '+l.date+' · '+l.count.toLocaleString()+' 条'+(l.stale?' · 超过 72 小时或时间异常，请更新':''):'未载入，请更新名单',k==='un'?unSite:csSite]}),['world','ImportYeti 美国海运提单','手动查询美国海运提单，交叉核验历史供应链。缺少记录不代表企业没有贸易。',tradeSite]].map(([i,title,desc,url])=>'<article class="panel sheet"><div class="ico">'+icon(i)+'</div><div><h3>'+title+'</h3><p>'+desc+'</p></div>'+link(url,'访问来源')+'</article>').join('')+'<div class="notice">'+icon('info')+'<div>两份名单仅用于名称初筛，不涵盖全部制裁、出口管制或关联企业。付款前请按所在地、目的地、币种及货物类型核实适用规则。</div></div>'
 if(staticSite){
  $('#refresh').innerHTML=icon('refresh')+'更新美国名单'
  $('#sources').insertAdjacentHTML('beforeend','<div class="import"><strong>网页版名单更新</strong><p>本页采用公开组织名称快照，未覆盖全部个人。美国商务部名单可在线更新。联合国名单请从 '+link('https://scsanctions.un.org/resources/xml/en/consolidated.xml','联合国官方下载 XML')+' 后在此导入。文件仅在本浏览器处理。更新后请重新核验。</p><label>导入联合国名单<input type="file" id="unFile" accept=".xml"></label></div>')
  $('#unFile').onchange=async e=>{if(!e.target.files.length)return;try{toast(await importUN(e.target.files[0]));await status();sourcesPage()}catch(err){toast(err.message)}}
 }
 $('#refresh').onclick=async e=>{
 let btn=e.currentTarget;btn.disabled=true;btn.textContent='正在下载…'
 try{if(staticSite){toast(await refreshUS());await status();return}let res=await request('/api/sync',{});await status();toast(res.busy?'更新正在进行':res.csl&&res.un?'两份名单已更新，请重新核验':'部分来源未能更新，已保留原有数据')}
 catch{toast('更新失败，请检查网络或本地服务')}
 finally{sourcesPage()}
 }
}
function page(key){
 if(key==='history'&&prior)exitDemo()
 $$('main>section').forEach(el=>el.hidden=el.id!==key)
 $$('nav button').forEach(b=>b.classList.toggle('active',b.dataset.page===key))
 if(location.hash!=='#'+key)history.replaceState(null,'','#'+key)
 if(key==='history')historyPage()
 if(key==='sources'){sourcesPage();status().then(sourcesPage)}
 window.scrollTo(0,0)
}
$$('nav button').forEach(b=>b.onclick=()=>page(b.dataset.page))
let opened=[]
window.addEventListener('beforeprint',()=>{opened=$$('.row').map(r=>r.open);$$('.row').forEach(r=>r.open=true)})
window.addEventListener('afterprint',()=>$$('.row').forEach((r,i)=>r.open=opened[i]))
function route(){
 const key=location.hash.slice(1)
 page(['history','sources'].includes(key)?key:'home')
}
window.addEventListener('hashchange',route)
async function init(){
 idle();status();if(location.hash)route()
 countries=await request('/countries.json').catch(()=>({}));if(location.hash==='#history')historyPage()
 let codes=Object.keys(countries).sort((a,b)=>countries[a].localeCompare(countries[b],'zh-CN'))
 const names=new Intl.DisplayNames(['en'],{type:'region'})
 for(let [group,arr] of [['常用地区','US GB DE FR IT NL AU CA JP KR SG VN IN AE HK CN TW'.split(' ')],['全部国家和地区',codes]]){
  let opt=document.createElement('optgroup');opt.label=group
  for(let code of arr)opt.append(new Option(countries[code]+' · '+code+' '+names.of(code),code))
  $('#country').append(opt)
 }
}
init()
