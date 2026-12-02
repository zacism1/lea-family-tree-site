// Pedigree / descendant tree (SVG) and simple offline places map. Vanilla JS.
(function(){
var NS='http://www.w3.org/2000/svg';
function el(n,a,p){var e=document.createElementNS(NS,n);for(var k in a)e.setAttribute(k,a[k]);if(p)p.appendChild(e);return e}
function txt(p,x,y,s,cls){var t=el('text',{x:x,y:y,class:cls||''},p);t.textContent=s;return t}
function clip(s,n){return s.length>n?s.slice(0,n-1)+'\u2026':s}
var W=236,H=46,GAPX=46,GAPY=14;

function span(p){if(p.l)return 'living';if(!p.b&&!p.d)return '';return (p.b||'?')+'\u2013'+(p.d||'?')}

function drawNode(svg,D,id,x,y,isRoot){
  var p=D[id];var g=el('g',{class:'node '+(p.s||'U')+(isRoot?' root':''),transform:'translate('+x+','+y+')',tabindex:0},svg);
  el('rect',{width:W,height:H},g);
  txt(g,8,19,clip(p.n,40));txt(g,8,34,span(p),'sub');
  var o=el('g',{class:'open'},g);var t=txt(o,W-52,34,'Open page');
  o.addEventListener('click',function(e){e.stopPropagation();location.href='people/'+id+'.html'});
  g.addEventListener('click',function(){go(id)});
  g.addEventListener('keydown',function(e){if(e.key==='Enter')go(id)});
  var ti=el('title',{},g);ti.textContent=p.n+(span(p)?' ('+span(p)+')':'');
}
function ghost(svg,x,y,label){var g=el('g',{class:'node ghost'},svg);g.setAttribute('transform','translate('+x+','+y+')');el('rect',{width:W,height:H},g);txt(g,8,28,label||'not yet identified','sub')}
function link(svg,x1,y1,x2,y2){var mx=(x1+x2)/2;el('path',{class:'link',d:'M'+x1+' '+y1+' C'+mx+' '+y1+' '+mx+' '+y2+' '+x2+' '+y2},svg)}

function pedigree(D,root,gens){
  var leaves=Math.pow(2,gens-1),rowH=H+GAPY;
  var width=gens*(W+GAPX),height=leaves*rowH+10;
  var svg=el('svg',{width:width,height:height,viewBox:'0 0 '+width+' '+height,role:'img'});
  function place(id,g,slot,from){ // slot = first leaf row index covered, covering 2^(gens-1-g) rows
    var cover=Math.pow(2,gens-1-g);var x=g*(W+GAPX),y;
    y=(slot+cover/2)*rowH-H/2-GAPY/2+5;
    var p=D[id];
    if(from)link(svg,from.x+W,from.y+H/2,x,y+H/2);
    drawNode(svg,D,id,x,y,g===0);
    if(g<gens-1){
      var half=cover/2;
      [[p.f,slot,'father'],[p.m,slot+half,'mother']].forEach(function(pr){
        if(pr[0])place(pr[0],g+1,pr[1],{x:x,y:y});
        else{var gy=(pr[1]+half/2)*rowH-H/2-GAPY/2+5,gx=(g+1)*(W+GAPX);link(svg,x+W,y+H/2,gx,gy+H/2);ghost(svg,gx,gy,pr[2]+' not yet identified')}
      });
    }
  }
  place(root,0,0,null);return svg;
}

function descendants(D,root,gens){
  var rowH=H+GAPY+6;
  function countLeaves(id,g){var c=D[id].c;if(g>=gens-1||!c.length)return 1;var n=0;c.forEach(function(k){n+=countLeaves(k,g+1)});return n}
  var rows=countLeaves(root,0);var width=gens*(W+GAPX),height=rows*rowH+10;
  var svg=el('svg',{width:width,height:height,viewBox:'0 0 '+width+' '+height,role:'img'});
  var seen={};
  function place(id,g,slot,from){
    var n=countLeaves(id,g);var x=g*(W+GAPX),y=(slot+n/2)*rowH-H/2-rowH/2+8;
    if(from)link(svg,from.x+W,from.y+H/2,x,y+H/2);
    drawNode(svg,D,id,x,y,g===0);
    var p=D[id];
    if(p.sp.length){var names=p.sp.map(function(s){return D[s].n}).join(' & ');txt(svg,x+8,y+H+11,'with '+clip(names,32),'sub').setAttribute('style','font-family:sans-serif;font-size:10px;fill:#7d6e62')}
    if(g<gens-1){var s=slot;p.c.forEach(function(k){if(seen[k])return;seen[k]=1;place(k,g+1,s,{x:x,y:y});s+=countLeaves(k,g+1)})}
  }
  place(root,0,0,null);return svg;
}

var D=window.TREE_DATA,box=document.getElementById('tree');
function readHash(){var h={};location.hash.replace(/^#/,'').split('&').forEach(function(kv){var a=kv.split('=');if(a[0])h[a[0]]=decodeURIComponent(a[1]||'')});return h}
function go(id){var m=document.getElementById('mode').value,g=document.getElementById('gens').value;location.hash='id='+id+'&mode='+m+'&gens='+g}
function render(){
  var h=readHash(),id=(h.id&&D[h.id])?h.id:window.TREE_ROOT,mode=h.mode||'anc',gens=parseInt(h.gens||document.getElementById('gens').value,10);
  document.getElementById('who').value=id;document.getElementById('mode').value=mode;document.getElementById('gens').value=String(gens);
  box.innerHTML='';
  if(!id){box.innerHTML='<p class="muted" style="padding:1rem">No people published yet.</p>';return}
  box.appendChild(mode==='desc'?descendants(D,id,gens):pedigree(D,id,gens));
}
if(D&&box){
  ['who','mode','gens'].forEach(function(i){document.getElementById(i).addEventListener('change',function(){go(document.getElementById('who').value)})});
  window.addEventListener('hashchange',render);render();
}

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
