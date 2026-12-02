// Pedigree / descendant tree (SVG) and simple offline places map. Vanilla JS, no libraries.
(function(){
var NS='http://www.w3.org/2000/svg';
function el(n,a,p){var e=document.createElementNS(NS,n);for(var k in a)e.setAttribute(k,a[k]);if(p)p.appendChild(e);return e}
function txt(p,x,y,s,cls){var t=el('text',{x:x,y:y,class:cls||''},p);t.textContent=s;return t}
function clip(s,n){return s.length>n?s.slice(0,n-1)+'\u2026':s}

var W=248,H=66,GAPX=64,GAPY=12,TOP=38,PAD=10;
var ROWH=H+GAPY;
var SIDE={p:'#a4492a',m:'#66742f'};          // father's side / mother's side
var KIDS=['#a4492a','#66742f','#c58f2c','#5b7c8d','#8a5a7a'];
var BC={c:'#66742f',p:'#c58f2c',l:'#a4492a'}; // birth-place confidence dots
var D=window.TREE_DATA,box=document.getElementById('tree');
var collapsed={},scale=1,cur=null; // cur = {svg,w,h,rootY}

function span(p){if(p.l)return 'living';if(!p.b&&!p.d)return '';return (p.b||'?')+'\u2013'+(p.d||'?')}
function nameParts(p){var m=/^(.*?)\s*\(born ([^)]*)\)\s*$/.exec(p.n);return m?{main:m[1],born:m[2]}:{main:p.n,born:''}}
function ancCount(id,seen){seen=seen||{};var p=D[id],n=0;[p.f,p.m].forEach(function(x){if(x&&!seen[x]){seen[x]=1;n+=1+ancCount(x,seen)}});return n}
function descCount(id,seen){seen=seen||{};var n=0;D[id].c.forEach(function(x){if(!seen[x]){seen[x]=1;n+=1+descCount(x,seen)}});return n}

function drawNode(L,id,x,y,o){
  var p=D[id],np=nameParts(p),g=el('g',{class:'node'+(o.root?' root':''),transform:'translate('+x+','+y+')',tabindex:0,role:'link'},L.nodes);
  el('rect',{class:'card',width:W,height:H,rx:8},g);
  if(o.color)el('rect',{class:'stripe',x:1.5,y:7,width:4,height:H-14,rx:2,fill:o.color},g);
  txt(g,14,20,clip(np.main,30),'nm');
  var sub=[span(p)];if(np.born)sub.push('n\u00e9e '+np.born);
  txt(g,14,36,clip(sub.filter(Boolean).join(' \u00b7 '),26),'sub');
  var bpTxt=p.bp?('b. '+clip(p.bp,32)):'birth place unknown';
  if(p.bp){el('circle',{cx:18,cy:52,r:3.2,fill:BC[p.bc]||BC.l},g);txt(g,26,56,bpTxt,'bp')}
  else txt(g,14,56,bpTxt,'bp none');
  var op=el('g',{class:'open'},g);el('rect',{x:W-64,y:24,width:60,height:17,fill:'transparent'},op);txt(op,W-60,36,'Open \u2197');
  op.addEventListener('click',function(e){e.stopPropagation();location.href='people/'+id+'.html'});
  g.addEventListener('click',function(){go(id)});
  g.addEventListener('keydown',function(e){if(e.key==='Enter')go(id)});
  var ti=el('title',{},g);ti.textContent=p.n+(span(p)?' ('+span(p)+')':'')+'\n'+(p.bpf?'Born: '+p.bpf:'Birth place unknown')+'\nClick to centre the tree on this person.';
  g.setAttribute('aria-label',ti.textContent.split('\n')[0]);
}
function ghost(L,x,cy,label){
  var g=el('g',{class:'node ghost'},L.nodes);g.setAttribute('transform','translate('+x+','+(cy-(H-22)/2)+')');
  el('rect',{class:'card',width:W,height:H-22,rx:8},g);txt(g,14,(H-22)/2+4,'? '+label,'sub')
}
function toggle(L,id,x,cy,state,count,color){ // state: 'open' (click to collapse) | 'closed' (click to expand)
  var g=el('g',{class:'tog no-print',transform:'translate('+x+','+cy+')'},L.nodes);
  g.setAttribute('role','button');g.setAttribute('tabindex',0);
  g.setAttribute('aria-label',state==='open'?'Collapse this branch':'Expand this branch ('+count+' hidden)');
  if(state==='closed'){
    var lab='+'+count,w=8+lab.length*7;
    el('rect',{x:6,y:-10,width:w,height:20,rx:10,fill:'#fff',stroke:color||'#bba98c'},g);txt(g,6+w/2,4,lab,'tc').setAttribute('text-anchor','middle');
  }else{
    el('circle',{r:8,cx:0,cy:0,fill:'#fff',stroke:color||'#bba98c','stroke-width':1.3},g);
    el('path',{d:'M-4 0H4',stroke:color||'#7d6e62','stroke-width':1.6},g);
  }
  var f=function(e){e.stopPropagation();collapsed[id]=(state==='open');redraw(true)};
  g.addEventListener('click',f);g.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();f(e)}});
}
function more(L,id,x,cy,count,label){ // generation limit reached: jump to this person
  var lab='+'+count+' '+label+' \u203a',w=14+lab.length*5.8;
  var g=el('g',{class:'more no-print',transform:'translate('+(x+W+6)+','+cy+')'},L.nodes);
  el('rect',{x:0,y:-10,width:w,height:20,rx:10},g);txt(g,w/2,4,lab,'tc').setAttribute('text-anchor','middle');
  g.addEventListener('click',function(e){e.stopPropagation();go(id)});
  var t=el('title',{},g);t.textContent='Beyond the generations shown. Click to centre the tree on this person.';
}
function bracket(L,x,cy,ys,color,dir){ // elbow from node edge to several targets one column over
  var bx=x+(dir>0?W+GAPX/2:-GAPX/2),sx=x+(dir>0?W:0),tx=x+(dir>0?W+GAPX:-GAPX+0);
  var lo=Math.min.apply(0,ys.concat([cy])),hi=Math.max.apply(0,ys.concat([cy]));
  var d='M'+sx+' '+cy+'H'+bx+'M'+bx+' '+lo+'V'+hi;
  ys.forEach(function(y){d+='M'+bx+' '+y+'H'+tx});
  el('path',{class:'link',d:d,stroke:color||'#bba98c'},L.links);
  el('circle',{cx:bx,cy:cy,r:3,fill:color||'#bba98c'},L.links);
}
var ORD=['','Parents','Grandparents','Great-grandparents'];
function genLabel(g,desc){
  if(g===0)return 'Selected person';
  var base=desc?['','Children','Grandchildren','Great-grandchildren']:ORD;
  if(g<4)return base[g];return (g-2)+'\u00d7 great-'+(desc?'grandchildren':'grandparents');
}
function frame(cols,rows,desc){
  var w=cols*(W+GAPX)-GAPX+PAD*2+86,h=TOP+rows*ROWH+PAD;
  var svg=el('svg',{width:w,height:h,viewBox:'0 0 '+w+' '+h,role:'img','aria-label':'Family tree'});
  var L={svg:svg,w:w,h:h};
  var bands=el('g',{},svg);
  for(var g=0;g<cols;g++){
    var x=PAD+g*(W+GAPX);
    if(g%2===1)el('rect',{x:x-GAPX/2,y:0,width:W+GAPX,height:h,class:'band'},bands);
    txt(bands,x+W/2,22,genLabel(g,desc),'gen').setAttribute('text-anchor','middle');
  }
  L.links=el('g',{},svg);L.nodes=el('g',{},svg);return L;
}

function pedigree(root,gens){
  function rows(id,g){var p=D[id];if(g>=gens-1||collapsed[id]||(!p.f&&!p.m))return 1;return (p.f?rows(p.f,g+1):1)+(p.m?rows(p.m,g+1):1)}
  var total=rows(root,0),L=frame(gens,total,false),slot=0;
  function place(id,g,side){
    var p=D[id],x=PAD+g*(W+GAPX),cy,top=TOP+PAD/2;
    var expandable=(p.f||p.m);
    if(g>=gens-1||collapsed[id]||!expandable){
      cy=top+slot*ROWH+ROWH/2;slot++;
      drawNode(L,id,x,cy-H/2,{root:g===0,color:g===0?'#a4492a':SIDE[side]});
      if(!expandable&&g<gens-1){ghost(L,PAD+(g+1)*(W+GAPX),cy,'parents not yet identified');bracket(L,x,cy,[cy],g===0?'#a4492a':SIDE[side],1)}
      if(expandable&&g>=gens-1)more(L,id,x,cy,ancCount(id),'earlier');
      else if(expandable)toggle(L,id,x+W,cy,'closed',ancCount(id),SIDE[side]);
      return cy;
    }
    var ys=[];
    [[p.f,'father','p'],[p.m,'mother','m']].forEach(function(pr){
      var s=g===0?pr[2]:side;
      if(pr[0])ys.push(place(pr[0],g+1,s));
      else if(!p.f&&!p.m){}
      else{var gy=top+slot*ROWH+ROWH/2;slot++;ghost(L,PAD+(g+1)*(W+GAPX),gy,pr[1]+' not yet identified');ys.push(gy)}
    });
    cy=(ys[0]+ys[ys.length-1])/2;
    bracket(L,x,cy,ys,g===0?'#a4492a':SIDE[side],1);
    drawNode(L,id,x,cy-H/2,{root:g===0,color:g===0?'#a4492a':SIDE[side]});
    if(g>0)toggle(L,id,x+W,cy,'open',0,SIDE[side]);
    L.rootY=g===0?cy:L.rootY;
    return cy;
  }
  var r=place(root,0,'p');L.rootY=r;return L;
}

function descendants(root,gens){
  var seen={};seen[root]=1;
  function kids(id){return D[id].c.filter(function(k){return D[k]})}
  function rows(id,g){var c=kids(id);if(g>=gens-1||collapsed[id]||!c.length)return 1;var n=0;c.forEach(function(k){n+=rows(k,g+1)});return n}
  // count rows first without marking seen twice: use a fresh visited set per pass
  var vis={};
  function layout(id,g,idx){ // returns node tree
    var c=kids(id).filter(function(k){return !vis[k]});
    var node={id:id,g:g,kids:[],idx:idx,nk:kids(id).length};
    if(g<gens-1&&!collapsed[id]){c.forEach(function(k,i){vis[k]=1;node.kids.push(layout(k,g+1,g===0?i:idx))})}
    return node;
  }
  vis[root]=1;var tree=layout(root,0,0);
  var DR=ROWH+14;
  function cnt(n){if(!n.kids.length)return 1;var s=0;n.kids.forEach(function(k){s+=cnt(k)});return s}
  var total=cnt(tree),maxg=0;(function m(n){maxg=Math.max(maxg,n.g);n.kids.forEach(m)})(tree);
  var cols=Math.max(maxg+1,Math.min(gens,2));
  var w=cols*(W+GAPX)-GAPX+PAD*2,h=TOP+total*DR+PAD;
  var L=frame(cols,total,true);L.svg.setAttribute('height',h);L.svg.setAttribute('viewBox','0 0 '+L.w+' '+h);L.h=h;
  var slot=0;
  function place(n){
    var x=PAD+n.g*(W+GAPX),cy,color=n.g===0?'#a4492a':KIDS[n.idx%KIDS.length];
    if(!n.kids.length){cy=TOP+PAD/2+slot*DR+DR/2-6;slot++}
    else{var ys=n.kids.map(place);cy=(ys[0]+ys[ys.length-1])/2;bracket(L,x,cy,ys,color,1)}
    drawNode(L,n.id,x,cy-H/2,{root:n.g===0,color:color});
    var p=D[n.id];
    if(p.sp.length){var names=p.sp.map(function(s){return D[s]?D[s].n.replace(/\s*\(born[^)]*\)/,''):''}).filter(Boolean).join(' & ');
      if(names)txt(L.nodes,x+14,cy+H/2+13,'\u26ad with '+clip(names,34),'spouse')}
    if(n.kids.length&&n.g>0)toggle(L,n.id,x+W,cy,'open',0,color);
    else if(!n.kids.length&&n.nk){
      if(n.g>=gens-1)more(L,n.id,x,cy,descCount(n.id),'later');
      else toggle(L,n.id,x+W,cy,'closed',descCount(n.id),color)}
    if(n.g===0)L.rootY=cy;
    return cy;
  }
  place(tree);return L;
}

// ---------- state, zoom, pan ----------
function readHash(){var h={};location.hash.replace(/^#/,'').split('&').forEach(function(kv){var a=kv.split('=');if(a[0])h[a[0]]=decodeURIComponent(a[1]||'')});return h}
function go(id){var m=document.getElementById('mode').value,g=document.getElementById('gens').value;collapsed={};location.hash='id='+id+'&mode='+m+'&gens='+g}
function applyScale(){if(!cur)return;cur.svg.setAttribute('width',Math.round(cur.w*scale));cur.svg.setAttribute('height',Math.round(cur.h*scale));var z=document.getElementById('zoomval');if(z)z.textContent=Math.round(scale*100)+'%'}
function setScale(s,cx,cy){
  s=Math.max(.25,Math.min(2,s));if(!cur||s===scale)return;
  var wr=box,k=s/scale;var px=(cx==null?wr.clientWidth/2:cx),py=(cy==null?wr.clientHeight/2:cy);
  var ax=(wr.scrollLeft+px)*k-px,ay=(wr.scrollTop+py)*k-py;scale=s;applyScale();wr.scrollLeft=ax;wr.scrollTop=ay;
}
function fitScale(){return cur?Math.max(.25,Math.min(1.2,(box.clientWidth-16)/cur.w)):1}
function startScale(){var f=fitScale();return Math.min(1,Math.max(f,box.clientWidth<700?.7:.75))}
function redraw(keep){
  var h=readHash(),id=(h.id&&D[h.id])?h.id:window.TREE_ROOT,mode=h.mode||'anc';
  var gens=parseInt(h.gens||(window.innerWidth<700?3:document.getElementById('gens').value),10);
  document.getElementById('who').value=id;document.getElementById('mode').value=mode;document.getElementById('gens').value=String(gens);
  var sl=box.scrollLeft,st=box.scrollTop;
  box.innerHTML='';
  if(!id){box.innerHTML='<p class="muted" style="padding:1rem">No people published yet.</p>';return}
  cur=mode==='desc'?descendants(id,gens):pedigree(id,gens);
  box.appendChild(cur.svg);
  var lg=document.getElementById('legend');if(lg)lg.className='legend no-print mode-'+mode;
  if(keep){applyScale();box.scrollLeft=sl;box.scrollTop=st}
  else{scale=startScale();applyScale();box.scrollLeft=0;box.scrollTop=Math.max(0,cur.rootY*scale-box.clientHeight/2)}
}
function bind(){
  ['who','mode','gens'].forEach(function(i){document.getElementById(i).addEventListener('change',function(){go(document.getElementById('who').value)})});
  window.addEventListener('hashchange',function(){collapsed={};redraw(false)});
  var b=function(id,f){var e=document.getElementById(id);if(e)e.addEventListener('click',f)};
  b('zin',function(){setScale(scale*1.2)});b('zout',function(){setScale(scale/1.2)});
  b('zfit',function(){setScale(fitScale())});b('z100',function(){setScale(1)});
  b('expall',function(){collapsed={};redraw(true)});
  box.addEventListener('wheel',function(e){if(e.ctrlKey||e.metaKey){e.preventDefault();var r=box.getBoundingClientRect();setScale(scale*(e.deltaY<0?1.1:1/1.1),e.clientX-r.left,e.clientY-r.top)}},{passive:false});
  // drag to pan with a mouse
  var drag=null;
  box.addEventListener('pointerdown',function(e){if(e.pointerType!=='mouse'||e.button!==0||e.target.closest('.node,.tog,.more'))return;drag={x:e.clientX,y:e.clientY,l:box.scrollLeft,t:box.scrollTop};box.classList.add('grab');box.setPointerCapture(e.pointerId)});
  box.addEventListener('pointermove',function(e){if(!drag)return;box.scrollLeft=drag.l-(e.clientX-drag.x);box.scrollTop=drag.t-(e.clientY-drag.y)});
  var end=function(){drag=null;box.classList.remove('grab')};box.addEventListener('pointerup',end);box.addEventListener('pointercancel',end);
  // pinch to zoom on touch screens (one finger still scrolls normally)
  var pin=null;function dist(t){var dx=t[0].clientX-t[1].clientX,dy=t[0].clientY-t[1].clientY;return Math.sqrt(dx*dx+dy*dy)}
  box.addEventListener('touchstart',function(e){if(e.touches.length===2)pin={d:dist(e.touches),s:scale}},{passive:true});
  box.addEventListener('touchmove',function(e){if(pin&&e.touches.length===2){e.preventDefault();var r=box.getBoundingClientRect();
    setScale(pin.s*dist(e.touches)/pin.d,(e.touches[0].clientX+e.touches[1].clientX)/2-r.left,(e.touches[0].clientY+e.touches[1].clientY)/2-r.top)}},{passive:false});
  box.addEventListener('touchend',function(e){if(e.touches.length<2)pin=null});
  window.addEventListener('beforeprint',function(){});
}
if(D&&box){bind();redraw(false)}

// ---------- offline places map (equirectangular, simplified outlines) ----------
var LAND=[
 [[113.3,-22],[114,-26],[115,-34],[118,-35],[123,-34],[129,-31.5],[134,-32.5],[138,-35],[140,-38],[146,-39],[150,-37.5],[153,-31],[153.5,-27],[150,-22],[146,-19],[145,-15],[143,-11],[142,-11],[141,-17],[136,-15],[136,-12],[131,-11.5],[129,-15],[126,-14],[122,-17],[119,-20]],
 [[144.7,-40.7],[148.3,-40.9],[148,-43.2],[146,-43.6],[145,-42.2]],
 [[172.7,-34.4],[175,-37],[178.5,-37.7],[175.2,-41.6],[174.8,-41.3],[173,-39.2]],
 [[172.7,-40.5],[174.2,-41.7],[173,-43.7],[171,-44.5],[169,-46.6],[166.5,-46],[168,-44],[171.5,-41.7]],
 [[-5.7,50],[1.4,51.2],[1.7,52.7],[0,53.5],[-2,55.8],[-1.8,57.6],[-3,58.6],[-5,58.6],[-6,56.5],[-4.8,55],[-3,54.8],[-3.2,53.4],[-4.6,52.8],[-5.2,51.7],[-3.5,51.3]],
 [[-6,52],[-6,54.3],[-5.5,54.5],[-7.2,55.3],[-8.5,54.5],[-10,54],[-10.4,52],[-9.5,51.5],[-8,51.8]]
];
window.drawMap=function(){
  var m=document.getElementById('map');if(!m)return;
  var pts=JSON.parse(m.getAttribute('data-points')||'[]');
  if(!pts.length){m.innerHTML='<p class="muted" style="padding:1.2rem">No mappable places yet.</p>';return}
  var lo=Math.min.apply(0,pts.map(function(p){return p.lon})),hi=Math.max.apply(0,pts.map(function(p){return p.lon}));
  var la=Math.min.apply(0,pts.map(function(p){return p.lat})),lb=Math.max.apply(0,pts.map(function(p){return p.lat}));
  var padx=Math.max(6,(hi-lo)*.15),pady=Math.max(4,(lb-la)*.15);lo-=padx;hi+=padx;la-=pady;lb+=pady;
  var w=900,h=Math.min(600,Math.max(260,w*(lb-la)/(hi-lo)));
  var sx=function(x){return (x-lo)/(hi-lo)*w},sy=function(y){return (lb-y)/(lb-la)*h};
  var svg=el('svg',{viewBox:'0 0 '+w+' '+h});
  var step=(hi-lo)>60?20:(hi-lo)>20?5:1;
  for(var x=Math.ceil(lo/step)*step;x<=hi;x+=step){el('line',{class:'grat',x1:sx(x),x2:sx(x),y1:0,y2:h},svg)}
  for(var y=Math.ceil(la/step)*step;y<=lb;y+=step){el('line',{class:'grat',y1:sy(y),y2:sy(y),x1:0,x2:w},svg)}
  LAND.forEach(function(poly){el('polygon',{class:'land',points:poly.map(function(c){return sx(c[0])+','+sy(c[1])}).join(' ')},svg)});
  pts.forEach(function(p){var a=el('a',{href:'#'+p.id},svg);el('circle',{cx:sx(p.lon),cy:sy(p.lat),r:6+Math.min(p.n,8),fill:'#a4492a','fill-opacity':.8,stroke:'#fff','stroke-width':1.5},a);
    var right=sx(p.lon)>w*0.6;var t=el('text',{x:sx(p.lon)+(right?-11:11),y:sy(p.lat)+4,'text-anchor':right?'end':'start'},a);t.textContent=p.name+' ('+p.n+')'});
  m.appendChild(svg);
};
})();
