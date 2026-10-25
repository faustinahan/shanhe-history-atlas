"""Load event-level evidence reviews without overwriting the retained chronology packs."""
from pathlib import Path
import json
ALLOWED={'year','dateLabel','title','short','summary','action','result','geography','politics','question','place','places','routes','forces','spatialRole','actualPlace'}
def load_reviews(content,places,sources):
 reviews={}
 for path in sorted(content.glob('review-0[1-4].json')):
  data=json.loads(path.read_text())
  for key,place in data.get('places',{}).items():
   assert key not in places or places[key]==place,('Conflicting reviewed place',key)
   places[key]=place
  for review in data['events']:
   key=review['id'];assert key not in reviews,key
   assert review['status'] in ['reviewed','limited']
   assert review['findings'] and review['routeAssessment'] and review['uncertainty']
   assert set(review.get('changes',{}))<=ALLOWED,key
   for i,evidence in enumerate(review['evidence']):
    assert all(evidence.get(k) for k in ['name','url','locator','supports','type']),key
    assert evidence['url'].startswith('https://'),key
    sid=f'review_{key}_{i}'
    sources[sid]={'name':evidence['name'],'url':evidence['url'],'type':{'primary':'史籍原文（后世编纂，须辨别编纂立场）','institution':'机构研究或藏品说明','research':'研究论文或专题讨论'}.get(evidence['type'],'历史资料')}
    evidence['sourceId']=sid
   assert review['evidence'] or review['status']=='limited',key
   reviews[key]=review
 return reviews

def reviewed_original(original,prefix,review):
 if not review:return original
 result={**original,**review.get('changes',{})}
 def local(key):
  assert key.startswith(prefix+'_'),('Cross-pack reviewed place',key)
  return key[len(prefix)+1:]
 changes=review.get('changes',{})
 for field in ['place']:
  if field in changes:result[field]=local(changes[field])
 if 'places' in changes:result['places']=[local(k) for k in changes['places']]
 if 'routes' in changes:result['routes']=[{**r,'keys':[local(k) for k in r['keys']]} for r in changes['routes']]
 if 'forces' in changes:result['forces']=[{**f,'place':local(f['place'])} for f in changes['forces']]
 # All changes are applied before building scenes, readings and source links.
 return result
