"""Assemble the reviewed chronology packs into the nationwide atlas data.
Pass the ancient and medieval JSON packs and the museum-art JSON as arguments.
The content files are retained in content/ for review and later extensions.
"""
from pathlib import Path
from collections import Counter
import json,sys
from urllib.parse import urlsplit,unquote,urlunsplit
import unicodedata
import runpy
review_helpers=runpy.run_path(str(Path(__file__).with_name("review-content.py")))
ROOT=Path(__file__).resolve().parents[1]
content=ROOT/'content';content.mkdir(exist_ok=True)
places={};sources={};periods=[];events=[];idmap={}
packs=[]
inputs=sys.argv[1:] or [str(content/'ancient.json'),str(content/'medieval.json'),str(content/'illustrations.json')]
for n,arg in enumerate(inputs[:2]):
 pack=json.loads(Path(arg).read_text());prefix=['anc','late'][n];packs.append((prefix,pack))
 (content/('ancient.json' if n==0 else 'medieval.json')).write_text(json.dumps(pack,ensure_ascii=False,indent=2))
 for key,value in pack['places'].items():places[prefix+'_'+key]=value
 for key,value in pack['sources'].items():sources[prefix+'_'+key]=value
 for p in pack['periods']:
  p=dict(p);p['id']=prefix+'_'+p['id'];periods.append(p)
 for e in pack['events']:idmap[(prefix,e['id'])]=prefix+'_'+e['id']
for filename,prefix in [('expansion-early.json','anc'),('expansion-late.json','late')]:
 path=content/filename
 if not path.exists():continue
 pack=json.loads(path.read_text());packs.append((prefix,pack))
 for key,value in pack['places'].items():
  qualified=prefix+'_'+key
  assert qualified not in places,'Duplicate place: '+qualified
  places[qualified]=value
 for key,value in pack['sources'].items():
  qualified=prefix+'_'+key
  assert qualified not in sources,'Duplicate source: '+qualified
  sources[qualified]=value
 for e in pack['events']:
  assert (prefix,e['id']) not in idmap,'Duplicate event: '+e['id']
  idmap[(prefix,e['id'])]=prefix+'_'+e['id']
reviews=review_helpers['load_reviews'](content,places,sources)
# Merge records that point at the same page; a repeated URL is not independent evidence.
def canonical_source_url(url):
 parts=urlsplit(url)
 return urlunsplit((parts.scheme.lower(),parts.netloc.lower(),unicodedata.normalize('NFC',unquote(parts.path)).rstrip('/'),parts.query,''))
source_aliases={};by_url={};unique_sources={}
for key,value in sources.items():
 url=canonical_source_url(value['url'])
 if url in by_url:
  canonical=by_url[url]
  if value.get('locator') and not unique_sources[canonical].get('locator'):unique_sources[canonical]['locator']=value['locator']
 else:
  canonical=key;by_url[url]=key;unique_sources[key]=dict(value)
  unique_sources[key]['canonicalUrl']=url
 source_aliases[key]=canonical
sources=unique_sources
for value in sources.values():value['role']='background' if '目录' in value['name'] or '卷目入口' in value.get('type','') else 'source'
art=json.loads(Path(inputs[2]).read_text());(content/'illustrations.json').write_text(json.dumps(art,ensure_ascii=False,indent=2));photos={k:{**v,'kind':'artifact','license':'CC0','licenseUrl':'https://creativecommons.org/publicdomain/zero/1.0/'} for k,v in art.items()}
portraits=[]
for filename in ['portraits-early.json','portraits-late.json']:
 for image in json.loads((content/filename).read_text())['images']:
  assert image['id'] not in photos
  photos[image['id']]=image;portraits.append(image)
TOPICS={
 '战争':('空间优势还需要组织、供给和信息配合。','讨论今天的交通与应急安排时，可以分别检查通道、备用资源、协作和中断后的恢复能力。'),
 '制度':('制度要通过人员、资源与地方执行发生作用。','讨论今天的公共治理时，可以追问规则怎样落实、谁承担成本、怎样获得反馈，以及调整机制是否有效。'),
 '经济':('流通、生产、财政与地方生活相互联系。','讨论今天的区域发展时，可以比较运输成本、供给保障与利益分配，同时检验哪些人受益、哪些人承担负担。'),
 '文化':('知识与文化的传播需要材料、组织和交流网络。','讨论今天的教育或文化传播时，可以追问信息如何保存和流通、哪些人能够参与、资源是否容易获取。'),
 '交流':('跨区域联系依赖通道、互信与交流制度。','讨论今天的地区合作时，可以追问运输与沟通是否可靠，不同参与者的目标和权利能否得到协调。'),
 '考古':('材料与解释之间需要可核对的证据链。','面对今天的资讯，可以分别检查材料出处、年代和推断步骤，并保留新证据改变现有认识的可能。')}
for prefix,pack in packs:
 for base_original in pack['events']:
  qualified=idmap[(prefix,base_original['id'])]
  review=reviews.get(qualified)
  original=review_helpers['reviewed_original'](base_original,prefix,review)
  e=dict(original);e['id']=idmap[(prefix,e['id'])];e['period']=prefix+'_'+e['period'];e['place']=prefix+'_'+e['place'];e['places']=list(dict.fromkeys([e['place']]+[prefix+'_'+k for k in e['places']]))
  e['sources']=list(dict.fromkeys(source_aliases[prefix+'_'+k] for k in e['refs']));
  if review:
   reviewed_sources=list(dict.fromkeys(source_aliases[x['sourceId']] for x in review['evidence']))
   e['backgroundSources']=e['sources']
   e['sources']=reviewed_sources if review['status']=='reviewed' else list(dict.fromkeys(reviewed_sources+e['sources']))
   e['audit']={**review,'reviewedAt':'2026-10-25','evidence':[{**x,'sourceId':source_aliases[x['sourceId']]} for x in review['evidence']]}
  e['refs']=e['sources'];e['history']=e['action'];e['phase']=next(p['name'] for p in periods if p['id']==e['period']);e['date']=str(e['year']);e['spatialRole']=e.get('spatialRole','事件相关地点（概略）')
  routes=[{**r,'keys':[prefix+'_'+k for k in r['keys']]} for r in e.get('routes',[])]
  e['routes']=routes
  e['forces']=[{**f,'place':prefix+'_'+f['place']} for f in e.get('forces',[])]
  mech,application=TOPICS[e['kind']]
  e['reflection']={'mechanism':mech+'本案例的具体条件是：'+e['geography'],'application':application,'limit':'古代的技术、财税、身份与权力关系不同；这里用于提出可比较的问题，不能作为某个现代政策效果或制度优劣的直接证据。','question':e['question']}
  text=[e['geography'],e['action'],e['result'],e['politics'],application+' '+e['question']]
  titles=[{'战争':'地形与补给怎样约束行动','制度':'制度面对怎样的空间条件','经济':'交通、资源与区域联系','文化':'知识与文化的地理环境','交流':'通道怎样连接不同地区','考古':'遗址与环境提供什么线索'}[e['kind']],e['title'],'发生了哪些变化','政治与社会怎样回应','带着具体问题比较今天']
  note='地点与路线为关键节点概览；不表示当日完整控制范围或逐日轨迹。'
  river_names={'黄河':['Huang'],'长江':['Chang Jiang','Yangtze'],'汉水':['Han'],'汉江':['Han'],'赣江':['Gan'],'松花江':['Songhua'],'黑龙江':['Amur','Heilong Jiang'],'西拉木伦河':['Xar Moron'],'塔里木河':['Tarim'],'海河':['Hai'],'永定河':['Yongding'],'珠江':['Xi'],'雅鲁藏布江':['Yarlung','Brahmaputra']}
  relevant_rivers=list(dict.fromkeys(n for name,names in river_names.items() if name in e['geography'] for n in names))
  e['steps']=[{'title':titles[i],'text':t,'interpretation':i in [0,3,4],'refs':[] if i==4 else e['refs'],'scene':{'places':e['places'],'routes':routes if i in [0,1,2] else [r for r in routes if r['type']=='policy'] if i==3 else [],'note':note,'rivers':relevant_rivers if i in [0,1,2] else []}} for i,t in enumerate(text)]
  e['readings']=[{'label':'行动与结果的资料线索','text':e['action']+e['result'],'refs':e['refs'],'interpretation':False},{'label':'地理条件与解释边界','text':e['geography'],'refs':e['refs'],'interpretation':True},{'label':'制度与社会后果','text':e['politics'],'refs':e['refs'],'interpretation':True}]
  links=[]
  for target in e.get('links',[]):
   if isinstance(target,list):target=target[0]
   assert (prefix,target) in idmap,'Unknown related event: '+target
   if (prefix,target) in idmap and target!=original['id']:links.append(idmap[(prefix,target)])
  e['links']=links
  # A nearby-period object is a captioned comparison, never an event photograph.
  eligible=[(k,a) for k,a in art.items() if a['earliest']-100<=e['year']<=a['latest']+100]
  e['photo']=min(eligible,key=lambda ka:abs((ka[1]['earliest']+ka[1]['latest'])/2-e['year']))[0] if eligible else None
  portrait_text=' '.join(str(e.get(k,'')) for k in ['title','short','action','summary'])
  matches=[a for a in portraits if any(k in portrait_text for k in a['keywords'])]
  matches.sort(key=lambda a:not any(k in e['title'] for k in a['keywords']))
  e['portraits']=[a['id'] for a in matches[:2]]
  events.append(e)
events.sort(key=lambda e:e['year']);periods.sort(key=lambda p:(p['start'],p['end']))
lookup={e['id']:e for e in events}
for i,e in enumerate(events):
 links=e['links'] or [x['id'] for x in events[max(0,i-1):i+2] if x['id']!=e['id']]
 e['links']=[[target,'延伸阅读',lookup[target]['summary']+'（联系需分别核对，不等于单一因果。）'] for target in links if target in lookup]
for link in json.loads((content/'causal-links.json').read_text()) if (content/'causal-links.json').exists() else []:
 assert link['from'] in lookup and link['to'] in lookup,link
 origin=lookup[link['from']]
 origin['links']=[l for l in origin['links'] if l[0]!=link['to']]
 origin['links'].insert(0,[link['to'],link['type'],link['note']])
assert len({e['id'] for e in events})==len(events)
assert all(e['year']!=0 and e['year']<1840 for e in events)
for e in events:
 assert e['period'] in {p['id'] for p in periods}
 assert e['sources'] and all(k in sources for k in e['sources']),e['id']
 assert all(k in places for k in e['places']),e['id']
 for r in e.get('routes',[]):
  assert r['type'] in ['military','supply','policy','rail'],e['id']
  assert len(r['keys'])>=2 and all(k in places for k in r['keys']),e['id']
 for step in e['steps']:
  assert all(k in places for k in step['scene']['places'])
  for r in step['scene']['routes']:assert len(r['keys'])>=2 and all(k in places for k in r['keys'])
 assert all(f['place'] in places for f in e['forces'])
for p in places.values():assert -180<=p['coord'][0]<=180 and -90<=p['coord'][1]<=90
payload='/* Source-backed chronology; see content/ and THIRD_PARTY_NOTICES.md. */\n'
for key,value in [('PERIODS',periods),('SOURCES',sources),('PLACES',places),('PHOTOS',photos),('EVENTS',events)]:payload+='window.ATLAS_'+key+'='+json.dumps(value,ensure_ascii=False,separators=(',',':'))+';\n'
(ROOT/'dist/history.js').write_text(payload)
report={'events':len(events),'periods':len(periods),'places':len(places),'sources':len(sources),'reviewedEvents':sum('audit' in e for e in events),'reviewLimitedEvents':sum(e.get('audit',{}).get('status')=='limited' for e in events),'eventsChangedByReview':sum(bool(r.get('changes')) for r in reviews.values()),'museumImages':len(art),'portraitImages':len(portraits),'eventsWithPortraits':sum(bool(e['portraits']) for e in events),'forceRecords':sum(len(e['forces']) for e in events),'routeRecords':sum(len(e['routes']) for e in events),'yearRange':[events[0]['year'],events[-1]['year']],'byPeriod':dict(Counter(e['phase'] for e in events)),'byTopic':dict(Counter(e['kind'] for e in events))}
(ROOT/'content/coverage.json').write_text(json.dumps(report,ensure_ascii=False,indent=2));print(json.dumps(report,ensure_ascii=False,indent=2))

review_report={'reviewedAt':'2026-10-25','scope':'逐条核对核心年代、行动、结果、地图军队节点与相关路线；地理与政治机制为解释，未复原逐日军路；不构成无争议或逐字史学认证。','total':len(events),'covered':sum('audit' in e for e in events),'limited':sum(e.get('audit',{}).get('status')=='limited' for e in events),'events':[{'id':e['id'],'year':e['year'],'title':e['title'],**e['audit']} for e in events if 'audit' in e]}
(ROOT/'dist/event-reviews.json').write_text(json.dumps(review_report,ensure_ascii=False,indent=2))
