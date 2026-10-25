"""Build audited political reference snapshots; never interpolate historic borders."""
import json,subprocess
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
baseline=json.loads((ROOT/'content/polity-baseline.json').read_text())
sources={};snapshots={};spans={600:(581,617),800:(750,850),1492:(1450,1520)}
for original in baseline['safeSnapshots']:
 s=dict(original);year=s['year'];s['id']='reference-'+str(year)
 s['validFrom'],s['validTo']=spans[year];s['notes']=s['sourceWarnings']
 source_id='baseline-'+str(year);sources[source_id]={'name':s['source']+' · '+str(year),'url':s['url'],'license':'GPL-3.0'};s['sourceIds']=[source_id]
 for f in s['features']:
  f['properties']['nameZh']=baseline['nameTranslations'].get(f['properties'].get('NAME'),f['properties'].get('NAME'))
 snapshots[year]=s
extra_path=ROOT/'content/polity-expansion.json'
extra=json.loads(extra_path.read_text()) if extra_path.exists() else {}
sources.update(extra.get('sources',{}))
for original in extra.get('snapshots',[]):
 s=dict(original)
 assert s.get('id') and s['validFrom']<=s['year']<=s['validTo'],s
 assert s['year']!=0 and s['year']<1840
 assert s.get('features') and isinstance(s['features'],list)
 assert s.get('sourceIds') and all(k in sources for k in s['sourceIds'])
 for f in s['features']:
  assert f['type']=='Feature' and f['geometry']['type'] in ['Polygon','MultiPolygon']
  assert f.get('properties',{}).get('nameZh'),s['id']
 snapshots[s['year']]=s
result={'safeSnapshots':sorted(snapshots.values(),key=lambda x:x['year']),'sources':sources,'referenceMaps':extra.get('referenceMaps',[]),'audit':extra.get('audit',[]),'coverageGaps':extra.get('coverageGaps',[]),'noInterpolation':True,'precision':'大陆尺度概略参考；保留实际快照年份，非逐日战线或完整直接控制图。'}
assert len({s['id'] for s in result['safeSnapshots']})==len(result['safeSnapshots'])
result=json.loads(subprocess.run(['node',str(ROOT/'scripts/orient-polities.cjs')],input=json.dumps(result),text=True,capture_output=True,check=True).stdout)
(ROOT/'dist/assets/history-maps.js').write_text('/* Audited references; see content/POLITY_SOURCES.md. GPL-3.0-or-later. */\nwindow.ATLAS_HISTORY_MAPS='+json.dumps(result,ensure_ascii=False,separators=(',',':'))+';\n')
print(json.dumps({'snapshots':len(result['safeSnapshots']),'years':[s['year'] for s in result['safeSnapshots']],'polityFeatures':sum(len(s['features']) for s in result['safeSnapshots'])},ensure_ascii=False))
