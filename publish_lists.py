"""Create public entity screening indexes without individual profiles or addresses."""
from server import DATA, PUBLIC, FILES, csv, ET, json, datetime, timezone
for key,file in FILES.items():
    if key=='csl':
        with file.open(encoding='utf-8-sig',newline='') as src:
            rows=[[r['name'],r['alt_names'],r['source'],r['entity_number'] or r['_id']] for r in csv.DictReader(src) if r['type'] not in ('Individual','Aircraft','Vessel') and r['name']]
        stamp=datetime.fromtimestamp(file.stat().st_mtime,timezone.utc).isoformat()
    else:
        root=ET.parse(file).getroot()
        rows=[[d.findtext('FIRST_NAME'),';'.join([n.text or '' for n in d.findall('ENTITY_ALIAS/ALIAS_NAME')]+[d.findtext('NAME_ORIGINAL_SCRIPT') or '']),d.findtext('UN_LIST_TYPE'),d.findtext('REFERENCE_NUMBER')] for d in root.findall('./ENTITIES/ENTITY')]
        stamp=root.get('dateGenerated')
    print(key,len(rows),stamp)
    (PUBLIC/(key+'.json')).write_text(json.dumps(dict(key=key,updated=stamp,rows=rows),ensure_ascii=False,separators=(',',':')),encoding='utf-8')
