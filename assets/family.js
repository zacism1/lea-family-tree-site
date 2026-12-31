// "Extended family" view: siblings, aunts/uncles, cousins and their descendants, with relationship labels
// relative to the selected person and to Zac. Works from the same (privacy-masked) TREE_DATA as the tree.
(function(){
var D=window.TREE_DATA;if(!D)return;
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function gr(n){var s='';for(var i=0;i<n;i++)s+='great-';return s}
function lab(g,d,sex,half){
  function f(m,w,n){return sex==='M'?m:(sex==='F'?w:n)}
  if(g===0&&d===0)return 'self';
  if(d===0){var b=g===1?f('father','mother','parent'):f('grandfather','grandmother','grandparent');return g<=2?b:gr(g-2)+f('grandfather','grandmother','grandparent')}
  if(g===0){var c=d===1?f('son','daughter','child'):f('grandson','granddaughter','grandchild');return d<=2?c:gr(d-2)+f('grandson','granddaughter','grandchild')}
  if(g===1&&d===1)return (half?'half-':'')+f('brother','sister','sibling');
  if(d===1)return gr(g-2)+f('uncle','aunt','aunt/uncle');
  if(g===1)return gr(d-2)+f('nephew','niece','niece/nephew');
  var n=Math.min(g,d)-1,r=Math.abs(g-d),o=['','first','second','third','fourth','fifth'][n]||(n+'th');
  return o+' cousin'+(r===0?'':r===1?' once removed':r===2?' twice removed':' '+r+' times removed');
}
function parents(x){return [D[x].f,D[x].m].filter(Boolean)}
function relMap(root,maxg,maxd){
  var anc={},fr=[root],g=0;anc[root]=[0,null];
  while(fr.length&&g<maxg){g++;var nx=[];fr.forEach(function(x){parents(x).forEach(function(p){if(!anc[p]){anc[p]=[g,g===1?p:anc[x][1]];nx.push(p)}})});fr=nx}
  var best={};
  Object.keys(anc).forEach(function(a){
    var ag=anc[a][0],via=anc[a][1],st=[[a,0]],seen={};seen[a]=1;
    while(st.length){var t=st.pop(),x=t[0],dd=t[1],cur=best[x];
      if(x!==root&&(!cur||ag+dd<cur[0]+cur[1]))best[x]=[ag,dd,via,a];
      if(dd<maxd)D[x].c.forEach(function(c){if(D[c]&&!seen[c]){seen[c]=1;st.push([c,dd+1])}})}
  });
  return {best:best,anc:anc};
}
function rlabel(root,x,best){
  if(x===root)return 'self';var b=best[x];if(!b)return '';
  var half=false;if(b[0]===1&&b[1]===1){var rp=parents(root),xp=parents(x);half=false}
  return lab(b[0],b[1],D[x].s,half);
}
function span(p){if(p.l)return p.lp?'possibly living':'living';if(!p.b&&!p.d)return '';return (p.b||'?')+'\u2013'+(p.d||'?')}
function plain(n){return n.replace(/\s*\(born[^)]*\)/,'')}
var ZR=window.TREE_ROOT,ZM=null;

// A recorded cousin is a direct association only. Never invent a parent or a common ancestor.
var ratings=window.LINK_RATINGS||{};
function rating(x,y){return ratings[[x,y].sort().join('-')]||'unrated'}
var ranks={confirmed:4,probable:3,unrated:2,lead:1,disputed:0};
var labels={confirmed:'Confirmed',probable:'Probable',unrated:'Unrated',lead:'Lead only',disputed:'Disputed'};
function neighbours(id){
  var p=D[id],out=[];
  function add(to,role){if(to&&D[to])out.push({id:to,role:role,grade:rating(id,to)})}
  add(p.f,'Father');add(p.m,'Mother');
  p.c.forEach(function(k){add(k,'Child')});
  p.sp.forEach(function(k){add(k,'Partner')});
  Object.keys(p.related||{}).forEach(function(k){var role=p.related[k];add(k,role.charAt(0).toUpperCase()+role.slice(1))});
  return out;
}
// Follow the shortest recorded connection, favouring the stronger chain on ties.
// Do not detour through a spouse to conceal a disputed parent.
function paths(start){
  var seen={},front=[start];
  seen[start]={steps:[],strength:4,score:0};
  while(front.length){
    var next=[];
    front.forEach(function(id){
      var prev=seen[id];
      neighbours(id).forEach(function(edge){
        var rank=ranks[edge.grade],strength=Math.min(rank,prev.strength),score=prev.score+rank;
        var old=seen[edge.id];
        if(old&&(old.steps.length<=prev.steps.length||old.strength>strength||
          (old.strength===strength&&old.score>=score)))return;
        if(!old)next.push(edge.id);
        seen[edge.id]={steps:prev.steps.concat([edge]),strength:strength,score:score};
      });
    });
    front=next;
  }
  return seen;
}
var routes=ZR&&D[ZR]?paths(ZR):{};
function profile(id){var v=D[id];return '<a href="people/'+id+'.html">'+esc(v.n)+'</a>'+(!v.l&&span(v)?' <small>('+span(v)+')</small>':'')}
function gradeBadge(grade){
  return '<span class="badge c-'+(ranks[grade]>=3?grade:'lead')+'">'+labels[grade]+'</span>';
}
function supported(){
  var rows=[];
  Object.keys(D).sort().forEach(function(id){
    neighbours(id).forEach(function(e){
      if((D[id].related&&D[id].related[e.id]&&id>e.id)||e.role==='Child'||(e.role==='Partner'&&id>e.id)||ranks[e.grade]<3)return;
      rows.push([id,D[id].n,e.role,e.id,D[e.id].n,labels[e.grade],
        new URL('people/'+id+'.html',location.href).href,new URL('people/'+e.id+'.html',location.href).href]);
    });
  });
  return rows;
}
var linkRows=supported();
function downloadLinks(){
  var rows=[['ID','Name','Relative is their','Relative ID','Relative name','Confidence','Profile','Relative profile']].concat(linkRows);
  var csv=rows.map(function(row){return row.map(function(x){
    return '"'+String(x).replace(/^[=+@-]/,"'$&").replace(/"/g,'""')+'"';
  }).join(',')}).join('\r\n');
  var url=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));
  var a=document.createElement('a');a.href=url;a.download='family-links.csv';
  document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(url)},1500);
}
function connection(id){
  var path=routes[id],me=D[id],atRoot=id===ZR;
  var html='<details class="kinpath"'+(location.hash.indexOf('path=1')!==-1?' open':'')+'><summary>';
  if(atRoot)html+='Family links &amp; research data';
  else if(!path)html+='No family connection recorded to Zac';
  else html+='Connection to Zac · '+path.steps.length+' link'+(path.steps.length===1?'':'s')+
    (path.strength<3?' · Needs review':'');
  html+='</summary>';
  if(!atRoot&&path){
    html+='<p>Start with '+profile(ZR)+'. Each relationship refers to the person immediately above it.</p><ol>';
    path.steps.forEach(function(edge){
      html+='<li><span class="kinrole">'+edge.role+'</span> '+profile(edge.id)+' '+gradeBadge(edge.grade)+'</li>';
    });
    html+='</ol>';
  }
  if(!path&&me.outside)html+='<p>Kept for comparison. <a href="evidence.html#long-buller">Why the two Mary Bullers differ</a>.</p>';else if(!path&&/ruled out/i.test(me.n))html+='<p>This match was ruled out and stays separate from the family.</p>';
  html+='<p>Ratings apply to individual links. Open either profile to see the evidence. Unrated links have no assigned confidence.</p>'+
    '<button class="btn no-print" type="button" id="kinexport">Download '+linkRows.length+' supported links (CSV)</button>'+
    '<p class="muted small">Whole tree · confirmed and probable pairs only. The file includes names and profile links, so keep it private.</p></details>';
  return html;
}

function go(id,reach){
  var params=new URLSearchParams(location.hash.slice(1));
  params.set('id',id);params.set('mode','fam');params.set('reach',reach);
  location.hash=params.toString();
}

window.renderFamily=function(box,S,reach){
  reach=reach||3;
  if(!ZM&&ZR&&D[ZR])ZM=relMap(ZR,6,8);
  var R=relMap(S,reach+1,8),best=R.best,me=D[S];
  function zlab(x){if(!ZM||!ZR)return '';if(x===ZR)return S===ZR?'':'Zac';if(S===ZR)return '';var b=ZM.best[x];return b?'Zac\u2019s '+rlabel(ZR,x,ZM.best):''}
  function tags(x){
    var t=[];if(x===S)t.push('<span class="tag me">selected</span>');
    else{var l=rlabel(S,x,best);if(l)t.push('<span class="tag">'+esc(l)+'</span>')}
    var z=zlab(x);if(z)t.push('<span class="tag z">'+esc(z)+'</span>');if(D[x].pp)t.push('<span class="tag hy">'+(parents(x).every(function(p){return rating(x,p)==='probable'})?'probable':'possible')+' parentage</span>');
    if(D[x].fatherDisputed)t.push('<span class="tag hy">father disputed</span>');if(D[x].hy)t.push('<span class="tag hy">possible ancestor</span>');
    return t.join('')}
  function partners(x){var p=D[x].sp.filter(function(s){return D[s]});if(!p.length)return '';
    return '<div class="fpart">with '+p.map(function(s){return '<a href="people/'+s+'.html">'+esc(plain(D[s].n))+'</a>'}).join(', ')+'</div>'}
  function card(x,big){
    var p=D[x],sp=span(p),bits=[sp,p.bp?'b. '+esc(p.bp):''].filter(Boolean).join(' \u00b7 ');
    return '<div class="fcard'+(big?' big':'')+'"><div class="fmain"><a class="fname" href="people/'+x+'.html">'+esc(plain(p.n))+'</a>'+(bits?'<div class="fsub">'+bits+'</div>':'')+'<div class="ftags">'+tags(x)+'</div>'+partners(x)+'</div>'+
      (x!==S?'<button class="fgo" type="button" data-id="'+x+'" aria-label="Show the family of '+esc(plain(p.n))+'"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="12" cy="12" r="6.5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="1.8" fill="currentColor"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg><span>Family</span></button>':'')+'</div>'}
  function kids(x,depth){
    var ks=D[x].c.filter(function(c){return D[c]&&best[c]&&c!==S});
    if(!ks.length)return '';
    return '<ul class="fkids">'+ks.map(function(c){return '<li>'+branch(c,depth+1)+'</li>'}).join('')+'</ul>'}
  function branch(x,depth){
    var k=kids(x,depth);
    if(!k)return card(x);
    var n=D[x].c.filter(function(c){return D[c]&&best[c]}).length;
    return '<details class="fbranch"'+(depth<3?' open':'')+'><summary>'+card(x)+'<span class="fcount">'+n+' child'+(n===1?'':'ren')+'</span></summary>'+k+'</details>'}
  function note(t){return '<p class="fnote">'+t+'</p>'}
  var h=[];
  // header
  h.push('<div class="fhead">'+card(S,true)+'</div>');
  h.push('<div class="seg reachseg no-print" id="reachseg" role="group" aria-label="How far to look"><span class="seglab">Reach</span>'+
    [[2,'Close'],[3,'Wider'],[4,'Widest']].map(function(r){return '<button type="button" data-r="'+r[0]+'"'+(r[0]===reach?' class="on"':'')+'>'+r[1]+'</button>'}).join('')+'</div>');
  h.push(connection(S));
  var related=Object.keys(me.related||{}).filter(function(k){return D[k]});
  var coparents=[];
  me.c.forEach(function(c){parents(c).forEach(function(id){
    if(id!==S&&me.sp.indexOf(id)<0&&coparents.indexOf(id)<0)coparents.push(id);
  })});
  if(coparents.length)h.push('<section class="fsec"><h2>Shared children</h2>'+coparents.map(function(id){
    return '<p>With '+profile(id)+' · '+me.c.filter(function(c){return parents(c).indexOf(id)>=0}).map(profile).join(', ')+'</p>';
  }).join('')+'</section>');
  if(related.length)h.push('<section class="fsec"><h2>Other family links</h2>'+related.map(function(k){
    return '<p>'+esc(me.related[k].charAt(0).toUpperCase()+me.related[k].slice(1))+' · '+profile(k)+' '+gradeBadge(rating(S,k))+'</p>';
  }).join('')+'</section>');
  // ancestors
  var ancs=Object.keys(R.anc).filter(function(a){return a!==S&&R.anc[a][0]<=reach}).sort(function(a,b){return R.anc[a][0]-R.anc[b][0]});
  var first=esc(plain(me.n).split(' ')[0]);
  h.push('<section class="fsec"><h2>Parents &amp; grandparents</h2>');
  if(!ancs.length)h.push(note('Parents not yet identified.'));
  else h.push('<ul class="fkids flat">'+ancs.map(function(a){return '<li>'+card(a)+'</li>'}).join('')+'</ul>');
  h.push('</section>');
  // siblings
  var sibs=Object.keys(best).filter(function(x){return best[x][0]===1&&best[x][1]===1});
  h.push('<section class="fsec"><h2>Siblings &amp; their families</h2>');
  if(!parents(S).length)h.push(note('Parents not yet identified, so siblings can\u2019t be found yet.'));
  else if(!sibs.length)h.push(note('No siblings recorded \u2013 '+first+'\u2019s siblings not yet researched.'));
  else h.push('<ul class="fkids flat">'+sibs.map(function(x){return '<li>'+branch(x,1)+'</li>'}).join('')+'</ul>');
  h.push('</section>');
  // aunts/uncles by side
  var PL=['','','Aunts & uncles','Great-aunts & great-uncles','Great-great-aunts & uncles'];
  parents(S).forEach(function(par){
    var sx=D[par].s,side=sx==='F'?'mother\u2019s':sx==='M'?'father\u2019s':'parent\u2019s';
    var any=false,out=[];
    for(var g=2;g<=reach+0;g++){
      var roots=Object.keys(best).filter(function(x){var b=best[x];return b[0]===g&&b[1]===1&&b[2]===par});
      // ancestors on this side at level g-1 (whose siblings these roots are)
      var lineAnc=Object.keys(R.anc).filter(function(a){return R.anc[a][0]===g-1&&R.anc[a][1]===par||(g-1===1&&a===par)});
      var sec=[];
      if(roots.length)sec.push('<ul class="fkids flat">'+roots.map(function(x){return '<li>'+branch(x,1)+'</li>'}).join('')+'</ul>');
      lineAnc.forEach(function(a){
        if(!parents(a).length)sec.push(note(esc(plain(D[a].n))+'\u2019s parents are not yet identified, so their siblings are unknown.'));
        else if(!roots.some(function(x){return D[x].f&&parents(a).indexOf(D[x].f)>-1||D[x].m&&parents(a).indexOf(D[x].m)>-1}))sec.push(note(esc(plain(D[a].n))+'\u2019s siblings not yet researched.'));
      });
      if(sec.length){any=true;out.push('<h3>'+(PL[g]||'Older relatives')+'</h3>'+sec.join(''))}
    }
    if(any)h.push('<section class="fsec"><h2>On '+first+'\u2019s '+side+' side</h2>'+out.join('')+'</section>');
  });
  // descendants
  var ch=me.c.filter(function(c){return D[c]});
  if(ch.length)h.push('<section class="fsec"><h2>Children &amp; descendants</h2><ul class="fkids flat">'+ch.map(function(x){return '<li>'+branch(x,1)+'</li>'}).join('')+'</ul></section>');
  box.innerHTML=h.join('');
  var download=box.querySelector('#kinexport');
  if(download)download.addEventListener('click',downloadLinks);
  [].forEach.call(box.querySelectorAll('.fgo'),function(b){b.addEventListener('click',function(e){e.preventDefault();e.stopPropagation();go(b.getAttribute('data-id'),reach)})});
  [].forEach.call(box.querySelectorAll('#reachseg button'),function(b){b.addEventListener('click',function(){go(S,parseInt(b.getAttribute('data-r'),10))})});
};

// person finder (all modes): type a name, pick a person
var q=document.getElementById('fvq'),res=document.getElementById('fvres'),IDX=window.SEARCH_INDEX||[];
if(q&&res){
  function pick(id){
    var mode=document.getElementById('mode').value||'anc';
    var params=new URLSearchParams(location.hash.slice(1));
    params.set('id',id);params.set('mode',mode);
    location.hash=params.toString();res.hidden=true;q.value='';
  }
  q.addEventListener('input',function(){
    var t=q.value.trim().toLowerCase();if(t.length<2){res.hidden=true;return}
    var ws=t.split(/\s+/),hits=IDX.filter(function(p){return D[p.id]&&ws.every(function(w){return p.t.indexOf(w)>-1})}).slice(0,8);
    res.innerHTML=hits.length?hits.map(function(p){return '<a href="#" data-id="'+p.id+'"><span>'+esc(p.name)+'</span><span>'+esc(p.span)+'</span></a>'}).join(''):'<div class="none">No matches</div>';res.hidden=false});
  res.addEventListener('click',function(e){var a=e.target.closest('a[data-id]');if(a){e.preventDefault();pick(a.getAttribute('data-id'))}});
  document.addEventListener('click',function(e){if(!e.target.closest('.fvfind'))res.hidden=true});
  q.addEventListener('keydown',function(e){if(e.key==='Enter'){var a=res.querySelector('a[data-id]');if(a){e.preventDefault();pick(a.getAttribute('data-id'))}}if(e.key==='Escape')res.hidden=true});
}
})();
