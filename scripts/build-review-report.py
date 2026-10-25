"""Publish the same event-level review ledger used by the atlas, with source locators."""
from pathlib import Path
from html import escape as esc
import json
ROOT=Path(__file__).resolve().parents[1]
d=json.loads((ROOT/'dist/event-reviews.json').read_text())
rows=[]
for e in d['events']:
 ev=''.join(f'<li><a href="{esc(s["url"],quote=True)}" target="_blank" rel="noopener noreferrer">{esc(s["name"])}</a><p>{esc(s["locator"])}<br>支撑：{esc(s["supports"])}</p></li>' for s in e['evidence'])
 findings=''.join(f'<li>{esc(s)}</li>' for s in e['findings'])
 changed='、'.join({'place':'主地点','places':'关联地点','routes':'路线','forces':'军队','dateLabel':'纪年表述','year':'排序年份','action':'行动正文','summary':'摘要','geography':'地理解读','result':'历史结果','spatialRole':'定位性质'}.get(k,k) for k in e.get('changes',{})) or '核心叙述保留，补具体出处与限制'
 status='核心事实已对照' if e['status']=='reviewed' else '存在待核项'
 rows.append(f'<article id="{esc(e["id"])}"><h2><a href="./?event={esc(e["id"])}&tab=evidence">{esc(e["title"])}</a></h2><p class="meta">{e["year"]} · {status} · {esc(e["id"])}</p><p>处理：{esc(changed)}</p><ul>{findings}</ul><p><b>军队与路线：</b>{esc(e["routeAssessment"])}</p><p><b>解释与不确定性：</b>{esc(e["uncertainty"])}</p><ol>{ev}</ol></article>')
html='''<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>山河纪 · 逐条史料核查清单</title><style>:root{color-scheme:light}*{box-sizing:border-box}body{margin:0;background:#f5f3e9;color:#293e31;font:15px/1.85 system-ui,sans-serif}main{max-width:900px;margin:auto;padding:32px 22px}h1{font:500 30px/1.5 Georgia,'Songti SC',serif}h2{font:500 21px/1.6 Georgia,'Songti SC',serif}a{color:#365c48;overflow-wrap:anywhere}article{padding:22px 0;border-top:1px solid #cfd4c3;scroll-margin-top:18px}p{margin:10px 0}li{margin:7px 0}.meta{font-size:12px;color:#617058}input{width:100%;padding:13px;border:1px solid #a7b29c;border-radius:3px;background:#fffef8;font:inherit;color:inherit}header{margin-bottom:24px}a:focus-visible,input:focus-visible{outline:2px solid #365c48;outline-offset:4px}[hidden]{display:none!important}</style></head><body><main><header><a href="./">← 返回山河纪</a><h1>逐条史料核查清单</h1>'''
html+=f'<p>{esc(d["reviewedAt"])} · 已记录 {d["covered"]}／{d["total"]} 个事件，其中 {d["limited"]} 条仍有待核项。</p><p>{esc(d["scope"])}</p><p>“已对照”表示核心年代、行动和地图节点已与所列材料比较，不意味着材料之间独立、所有细节均有定论或整个学界已达共识。未证实的连续行军不补造，现代坐标仅定位古地附近。</p><p><a href="event-reviews.json" download>下载完整核查数据（JSON）</a></p><label for="search">搜索事件、人物、年份或出处</label><input id="search" type="search" placeholder="如：赤壁、交子、清史稿…"><p id="count" role="status"></p></header>'+''.join(rows)
html+='''</main><script>const input=document.querySelector('#search'),rows=[...document.querySelectorAll('article')],count=document.querySelector('#count');function filter(){const q=input.value.trim().toLowerCase();let n=0;for(const r of rows){r.hidden=!r.textContent.toLowerCase().includes(q);if(!r.hidden)n++;}count.textContent='显示 '+n+' 条';}input.addEventListener('input',filter);filter();</script></body></html>'''
(ROOT/'dist/event-reviews.html').write_text(html)
