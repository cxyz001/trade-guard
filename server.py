"""TradeGuard: loopback-only, read-only vendor research service. Python 3.10+."""
import http.client
import csv, json, re, io, os, threading, time, unicodedata, webbrowser, sys
from concurrent.futures import ThreadPoolExecutor, wait
from datetime import date, datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlencode, quote
from urllib.request import urlopen, Request
from email.utils import parsedate_to_datetime
from xml.etree import ElementTree as ET

ROOT=Path(__file__).resolve().parent
DATA=ROOT/'data'
PUBLIC=ROOT/'docs'
DATA.mkdir(exist_ok=True)
PORT=8731
ORIGIN=f'http://127.0.0.1:{PORT}'
SOURCES={'csl':'https://data.trade.gov/downloadable_consolidated_screening_list/v1/consolidated.csv',
         'un':'https://scsanctions.un.org/resources/xml/en/consolidated.xml'}
FILES={'csl':DATA/'csl.csv','un':DATA/'un.xml'}
state={}
sync_lock=threading.Lock()
pool=ThreadPoolExecutor(8)
countries=json.loads((PUBLIC/'countries.json').read_text('utf8'))
def norm(name):
    return ''.join(x for x in unicodedata.normalize('NFKD',name or '').casefold().replace('&','and') if x.isalnum())
def core(name):
    return norm(re.sub(r'(?:[\s.,，()]+(?:co|ltd|limited|inc|llc|corp|corporation|plc|gmbh|pvt|ag|bv|sa|company|incorporated)\.?)+[. ,]*$|股份有限公司$|有限公司$','',name or '',flags=re.I))
def index_list(key,raw):
    exact,base={},{}
    if key=='csl':
        rows=((d['name'],d['alt_names'].split(';'),d['source'],d['entity_number'] or d['_id'],d['addresses'][:155]) for d in csv.DictReader(io.StringIO(raw.decode('utf-8-sig'))))
    else:
        rows=((d.findtext('FIRST_NAME'),[n.text for n in d.findall('ENTITY_ALIAS/ALIAS_NAME')]+[d.findtext('NAME_ORIGINAL_SCRIPT')],d.findtext('UN_LIST_TYPE'),d.findtext('REFERENCE_NUMBER'),d.findtext('ENTITY_ADDRESS/COUNTRY')) for d in ET.fromstring(raw).findall('./ENTITIES/ENTITY'))
    count=0
    for name,aliases,src,num,addr in rows:
        if not name:continue
        count+=1
        record=dict(name=name,source=src,ref=num,addr=addr or '')
        for n in [name,*aliases]:
            if not n or not n.strip():continue
            k=norm(n)
            if k:exact.setdefault(k,[]).append(record)
            b=core(n)
            if len(b)>=5:base.setdefault(b,[]).append(record)
    if count<(10000 if key=='csl' else 100):raise ValueError('Incomplete list')
    return count,exact,base

def load_list(key,refresh=False):
    path=FILES[key]
    if refresh:
        for attempt in range(2):
            try:
                with urlopen(Request(SOURCES[key],headers={'User-Agent':'TradeGuard/1.0'}),timeout=40) as r:
                    raw=r.read()
                    ts=parsedate_to_datetime(r.headers['Last-Modified']).timestamp() if r.headers.get('Last-Modified') else time.time()
                    break
            except (OSError,http.client.HTTPException):
                if attempt:raise
    else:
        raw=path.read_bytes()
        ts=path.stat().st_mtime
    if key=='un':
        ts=datetime.fromisoformat(ET.fromstring(raw).get('dateGenerated').replace('Z','+00:00')).timestamp()
    idx=index_list(key,raw)
    if refresh:
        tmp=path.with_suffix('.tmp')
        tmp.write_bytes(raw)
        os.utime(tmp,(ts,ts))
        tmp.replace(path)
    state[key]=(ts,*idx)
def status(key,s):
    if not s:return dict(count=0,stale=True,date='',key=key)
    return dict(key=key,count=s[1],date=datetime.fromtimestamp(s[0],timezone.utc).strftime('%Y-%m-%d %H:%M UTC'),stale=not -3600<time.time()-s[0]<72*3600)
def sync():
    if not sync_lock.acquire(False):return {'busy':True}
    try:
        with ThreadPoolExecutor(2) as p:
            jobs={k:p.submit(load_list,k,True) for k in SOURCES}
            return {k:f.exception() is None for k,f in jobs.items()}
    finally:sync_lock.release()
def screen(name,payee):
    out=[]
    for key in SOURCES:
        s=state.get(key)
        found={}
        if s:
            for who,term in [('供应商',name),('收款方',payee)]:
                if not term or (who=='收款方' and norm(name)==norm(term)):continue
                for mode,rows in [('名称匹配',s[2].get(norm(term),[])),('去后缀相似',s[3].get(core(term),[]))]:
                    for row in rows:
                        found.setdefault((row['source'],row['ref'],row['name']),dict(**row,who=who,mode=mode))
        out.append(dict(**status(key,s),total=len(found),hits=list(found.values())[:10]))
    return out

def request_json(url,data=None):
    body=json.dumps(data).encode() if data else None
    req=Request(url,data=body,headers={'User-Agent':'TradeGuard/1.0','Content-Type':'application/json'})
    for attempt in range(2):
        try:
            with urlopen(req,timeout=9) as r:
                return json.load(r)
        except (OSError,ValueError,http.client.HTTPException) as exc:
            if attempt or getattr(exc,'code',500)<500:raise
            time.sleep(0.35)
def gleif(name,country,reg):
    args={'filter[entity.legalName]':name,'page[size]':30}
    if country:args['filter[entity.legalAddress.country]']=country
    payload=request_json('https://api.gleif.org/api/v1/lei-records?'+urlencode(args,quote_via=quote))
    hits=[]
    for x in payload['data']:
        a=x['attributes']; e=a['entity']; addr=e['legalAddress']; r=a['registration']
        names=[e['legalName']['name']]+[n['name'] for n in e.get('otherNames',[])+e.get('transliteratedOtherNames',[])]
        number=e['registeredAs'] or ''
        eq=any(norm(n)==norm(name) for n in names)
        hits.append(dict(lei=x['id'],name=names[0],number=number,country=addr['country'],area=e.get('jurisdiction'),city=addr['city'],
                         status=e['status'],leiStatus=r['status'],created=(e.get('creationDate') or '')[:10],updated=r['lastUpdateDate'][:10],
                         exact=eq,regMatch=bool(reg and number and norm(reg)==norm(number))))
    hits.sort(key=lambda h:(h['exact'],h['regMatch'],h['status']=='ACTIVE'),reverse=True)
    return dict(records=hits[:6],total=payload['meta']['pagination']['total'],date=payload['meta']['goldenCopy']['publishDate'][:10])
def awards(name):
    today=date.today()
    start=f'{today.year-4}-01-01'
    fields=['Award ID','Recipient Name','Start Date','End Date','Award Amount','Awarding Agency']
    data={'filters':{'recipient_search_text':[name],'award_type_codes':['A','B','C','D'],'time_period':[{'start_date':start,'end_date':today.isoformat()}]},
          'fields':fields,'page':1,'limit':25,'sort':'Start Date','order':'desc','subawards':False}
    payload=request_json('https://api.usaspending.gov/api/v2/search/spending_by_award/',data)
    hits=[dict(id=x['Award ID'],name=x['Recipient Name'],start=x['Start Date'],amount=x['Award Amount'],agency=x['Awarding Agency'],url='https://www.usaspending.gov/award/'+quote(x['generated_internal_id'],safe='')) for x in payload['results'] if norm(x['Recipient Name'])==norm(name) and start<=(x['Start Date'] or '')<=today.isoformat()]
    return dict(records=hits[:5],total=len(hits),start=start)
def check(d):
    name=d['name'].strip()
    payee=d.get('payee','').strip()
    country=d.get('country','')
    reg=d.get('reg','').strip()
    if len(norm(name))<2 or (country and country not in countries):raise ValueError()
    result={'lists':screen(name,payee),'same':bool(payee and norm(payee)==norm(name)),'checked':datetime.now().astimezone().isoformat(timespec='seconds')}
    jobs={}
    if d.get('online',True):
        jobs={'gleif':pool.submit(gleif,name,country,reg),'awards':pool.submit(awards,name)}
        wait(jobs.values(),timeout=20)
    for k in ['gleif','awards']:
        if k not in jobs:result[k]={'error':'本次未联网查询'}
        elif not jobs[k].done() or jobs[k].exception():result[k]={'error':'数据源暂不可用，请稍后重试'}
        else:result[k]=jobs[k].result()
    return result

class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args):pass
    def send(self,content,kind='application/json',code=200):
        if not isinstance(content,bytes):content=json.dumps(content,ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header('Content-Type',kind+'; charset=utf-8')
        self.send_header('Content-Length',str(len(content)))
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Referrer-Policy','no-referrer')
        self.send_header('Content-Security-Policy',"default-src 'self'; connect-src 'self' https://api.gleif.org; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'")
        self.end_headers()
        try:self.wfile.write(content)
        except OSError:pass
    def do_GET(self):
        if self.headers.get('Host')!=ORIGIN[7:]:return self.send({},code=403)
        path=self.path.split('?')[0]
        if path=='/api/status':return self.send(dict(service='TradeGuard',lists=[status(k,state.get(k)) for k in SOURCES],busy=sync_lock.locked()))
        name='index.html' if path=='/' else path[1:]
        types={'html':'text/html','css':'text/css','js':'application/javascript','svg':'image/svg+xml','json':'application/json'}
        if not re.fullmatch(r'[a-z0-9-]+\.(html|css|js|svg|json)',name) or not (PUBLIC/name).is_file():return self.send({},code=404)
        self.send((PUBLIC/name).read_bytes(),types[name.split('.')[-1]])
    def do_POST(self):
        if self.headers.get('Origin')!=ORIGIN or self.headers.get('Host')!=ORIGIN[7:] or self.headers.get_content_type()!='application/json':return self.send({},code=403)
        try:
            n=int(self.headers['Content-Length'])
            if not 0<n<4096:raise ValueError()
            d=json.loads(self.rfile.read(n))
            if not isinstance(d,dict) or not all(isinstance(v,bool) if k=='online' else isinstance(v,str) and len(v)<=200 for k,v in d.items()):raise ValueError()
            if self.path=='/api/check':return self.send(check(d))
            if self.path=='/api/sync':return self.send(sync())
            self.send({},code=404)
        except (ValueError,TypeError,KeyError,AttributeError):self.send({'error':'请检查企业名称和注册地'},code=400)
        except Exception:self.send({'error':'本地服务错误，请重试'},code=500)

if __name__=='__main__':
    try:server=ThreadingHTTPServer(('127.0.0.1',PORT),Handler)
    except OSError:
        if request_json(ORIGIN+'/api/status').get('service')=='TradeGuard':webbrowser.open(ORIGIN)
        raise SystemExit
    for key in SOURCES:
        try:load_list(key)
        except Exception:pass
    if '--open' in sys.argv:webbrowser.open(ORIGIN)
    print(ORIGIN,flush=True)
    server.serve_forever()
