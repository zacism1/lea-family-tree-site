import json, re, subprocess, collections, os, html, itertools, sys
from pathlib import Path
from bs4 import BeautifulSoup as BS
def read(f):return Path(f).read_text(encoding='utf8')
def dat(f,k):return json.JSONDecoder().raw_decode(read(f).split(k,1)[1])[0]
def pf(k):return f'people/{k}.html'
d=dat('index.html','window.TREE_DATA=')
def n(k):return d.get(k,{}).get('n','')
def soup(f):return BS(read(f),'lxml')
def txt(el):return ' '.join(el.stripped_strings)

levels=['disputed','lead','unrated','probable','confirmed']
def pair(a,b):return tuple(sorted((a,b)))
edges={}
def mark(a,b,rating):
 p=pair(a,b)
 edges[p]=min(edges.get(p,4),levels.index(rating))
for k in sorted(d):
 t=soup(pf(k))
 for li in t.select('.timeline li'):
  label=li.select_one('strong')
  if not label or txt(label)!='Married':continue
  badge=li.select_one('.badge')
  if not badge:continue
  for e in li.select('a[href*="/people/P"]'):
   spouse=e['href'].split('/')[-1][:-5]
   if spouse in d[k]['sp'] and txt(badge) in ['confirmed','probable']:mark(k,spouse,txt(badge))
 for dt in t.select('dl.fam dt'):
  label=txt(dt)
  if label not in ('Parents','Partner','Children','Partners'):continue
  dd=dt.find_next_sibling('dd')
  if not dd:continue
  entries=[dd] if label=='Parents' else [BS(x,'lxml')for x in str(dd).split('<br/>')]
  for x in entries:
   badge=x.select_one('.badge')
   if not badge:continue
   status=txt(badge)
   for a in x.select('a[href*="/people/P"]'):
    j=a['href'].split('/')[-1][:-5]
    if j not in [d[k]['f'],d[k]['m']]+d[k]['c']+d[k]['sp']:continue
    if status=='father disputed' and j==d[k]['m']:continue
    mark(k,j,'disputed' if 'disputed' in status else 'lead' if status in ['unverified lead','possible'] else 'probable' if status.startswith('probable') else 'confirmed' if status=='confirmed' else 'unrated')

# These additions have evidence in the profiles but no machine-readable badges.
def pid(i):return 'P%04d'%i
def parents(ids,confidence='probable'):
 for k in map(pid,ids):
  for p in [d[k]['f'],d[k]['m']]:
   if p:mark(k,p,confidence)
# Family notices, Lambe birth entries, Eeles registrations and family identifications.
parents([51,98,99,100,274,290,292,293,294,295,297,298,299,*range(304,311),
         313,314,318,320,322,325,*range(330,335),336,*range(342,350),351,352])
parents([300,316,329],'confirmed')
for a,b in [(9,10),(12,13),(11,302),(290,291),(300,301),(295,296),(342,350)]:
 mark(pid(a),pid(b),'confirmed' if a in [9,12,11,290,300] else 'probable')
for a,b in [(290,303),(304,311),(305,312),(306,317),(308,327),(309,328),(310,335),
            (313,315),(325,326),(325,337),(98,319),(98,323),(99,324)]:
 mark(pid(a),pid(b),'probable')
parents([353,355,357,368,372,373])
parents([354,356,362,363,364,367],'confirmed')
for a,b,level in [(354,357,'confirmed'),(355,358,'confirmed'),(369,370,'confirmed'),(368,371,'confirmed'),
                 (258,367,'probable'),(8,361,'probable'),(248,365,'probable'),(249,366,'confirmed')]:
 mark(pid(a),pid(b),level)
# An uncertain or disputed identification always wins over an optimistic badge.
for k,p in d.items():
 if p.get('fatherDisputed'):mark(k,p['f'],'disputed')
 if p.get('pp') and k not in {pid(i) for i in [*range(342,350),351,352]}:
  for j in [p['f'],p['m']]:
   if j:mark(k,j,'lead')
 if 'ruled out' in p['n'].lower() or p.get('outside'):
  for j in p['sp']:edges.pop(pair(k,j),None)
 seen=set()
 for j in p['c']:
  assert j not in seen and k in (d[j]['f'],d[j]['m']),(k,j)
  seen.add(j)
 for j in [p['f'],p['m']]:
  if j:assert k in d[j]['c'],(k,j)
 for j in p['sp']:assert k in d[j]['sp'],(k,j)
 for j,r in p.get('related',{}).items():assert d[j]['related'][k]=={'granddaughter':'grandmother','grandmother':'granddaughter'}.get(r,r),(k,j)
def verify(k,path):
 assert k not in path, (k,path)
 for j in d[k]['c']:verify(j,path+[k])
for k in d:verify(k,[])
ratings={'-'.join(p):levels[rank] for p,rank in sorted(edges.items())}
out='// Generated from the profile evidence by scripts/relationships.py\nwindow.LINK_RATINGS='+json.dumps(ratings,indent=2)+';\n'
print(len(d),'profiles checked.',collections.Counter(ratings.values()))
if __name__=='__main__':
 target=Path('assets/link-ratings.js')
 if '--check' in sys.argv:assert read(target)==out,'Rebuild link ratings'
 else:target.write_bytes(out.encode('utf8'))
