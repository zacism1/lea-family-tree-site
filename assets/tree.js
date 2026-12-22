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
var collapsed={},scale=1,cur=null,verticalShowAll=true;
var phone=window.matchMedia('(max-width: 760px)');
function coarse(){return (window.matchMedia&&matchMedia('(pointer:coarse)').matches)||window.innerWidth<700} // cur = {svg,w,h,rootY}

function span(p){if(p.l)return p.lp?'possibly living':'living';if(!p.b&&!p.d)return '';return (p.bx&&p.b?'c. ':'')+(p.b||'?')+'\u2013'+(p.d||'?')}
function nameParts(p){var m=/^(.*?)\s*\(born ([^)]*)\)\s*$/.exec(p.n);return m?{main:m[1],born:m[2]}:{main:p.n,born:''}}
function ancCount(id,seen){seen=seen||{};var p=D[id],n=0;[p.f,p.m].forEach(function(x){if(x&&!seen[x]){seen[x]=1;n+=1+ancCount(x,seen)}});return n}
function descCount(id,seen){seen=seen||{};var n=0;D[id].c.forEach(function(x){if(!seen[x]){seen[x]=1;n+=1+descCount(x,seen)}});return n}

function drawNode(L,id,x,y,o){
  var p=D[id],np=nameParts(p),g=el('g',{class:'node'+(o.root?' root':'')+(p.hy?' hypo':''),transform:'translate('+x+','+y+')',tabindex:0,role:'link'},L.nodes);
  el('rect',{class:'card',width:W,height:H,rx:8},g);
  if(o.color)el('rect',{class:'stripe',x:1.5,y:7,width:4,height:H-14,rx:2,fill:o.color},g);
  txt(g,14,20,clip(np.main,30),'nm');
  var sub=[span(p)];if(np.born)sub.push('n\u00e9e '+np.born);if(p.th)sub.push(p.th+(p.tu?' (?)':''));
  txt(g,14,36,clip(sub.filter(Boolean).join(' \u00b7 '),p.th?34:26),'sub');
  var bpTxt=p.bp?('b. '+clip(p.bp,32)):'birth place unknown';
  if(p.bp){el('circle',{cx:18,cy:52,r:3.2,fill:BC[p.bc]||BC.l},g);txt(g,26,56,bpTxt,'bp')}
  else txt(g,14,56,bpTxt,'bp none');
  L.pos[id]=L.pos[id]||{x:x,y:y};
  if(!coarse()){var op=el('g',{class:'open'},g);el('rect',{x:W-64,y:24,width:60,height:17,fill:'transparent'},op);txt(op,W-60,36,'Open \u2197');
  op.addEventListener('click',function(e){e.stopPropagation();location.href='people/'+id+'.html'});}
  var act=function(){if(coarse())sheet(id);else{go(id);sheet(id)}};
  g.addEventListener('click',act);
  g.addEventListener('keydown',function(e){if(e.key==='Enter')act()});
  var ti=el('title',{},g);ti.textContent=p.n+(span(p)?' ('+span(p)+')':'')+'\n'+(p.bpf?'Born: '+p.bpf+(p.bpt?' \u00b7 '+p.bpt:''):'Birth place unknown')+'\nClick to centre the tree on this person.';
  g.setAttribute('aria-label',ti.textContent.split('\n')[0]);
}
function ghost(L,x,cy,label){
  var g=el('g',{class:'node ghost'},L.nodes);g.setAttribute('transform','translate('+x+','+(cy-(H-22)/2)+')');
  el('rect',{class:'card',width:W,height:H-22,rx:8},g);txt(g,14,(H-22)/2+4,'? '+label,'sub')
}
function toggle(L,id,x,cy,state,count,color){ // state: 'open' (click to collapse) | 'closed' (click to expand)
  var g=el('g',{class:'tog no-print',transform:'translate('+x+','+cy+')'},L.nodes);
  if(coarse())el('circle',{r:19,cx:0,cy:0,fill:'transparent'},g);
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
function bracket(L,x,cy,ys,color,dir,disputed){ // elbow from node edge to several targets one column over
  var bx=x+(dir>0?W+GAPX/2:-GAPX/2),sx=x+(dir>0?W:0),tx=x+(dir>0?W+GAPX:-GAPX+0);
  var lo=Math.min.apply(0,ys.concat([cy])),hi=Math.max.apply(0,ys.concat([cy]));
  var d='M'+sx+' '+cy+'H'+bx+'M'+bx+' '+lo+'V'+hi;
  ys.forEach(function(y,i){
    var edge='M'+bx+' '+y+'H'+tx;
    if(disputed&&disputed[i])el('path',{class:'link parentage-disputed',d:edge,stroke:color},L.links);
    else d+=edge;
  });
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
  var L={svg:svg,w:w,h:h,pos:{}};
  var bands=el('g',{},svg);
  for(var g=0;g<cols;g++){
    var x=PAD+g*(W+GAPX);
    if(g%2===1)el('rect',{x:x-GAPX/2,y:0,width:W+GAPX,height:h,class:'band'},bands);
    txt(bands,x+W/2,22,genLabel(g,desc),'gen').setAttribute('text-anchor','middle');
  }
  L.links=el('g',{},svg);L.nodes=el('g',{},svg);return L;
}

function sibLine(L,id,x,cy){
  var p=D[id],seen={},sib=[];
  [p.f,p.m].forEach(function(q){if(q&&D[q])D[q].c.forEach(function(c){if(c!==id&&!seen[c]&&D[c]){seen[c]=1;sib.push(c)}})});
  if(!sib.length)return;
  var names=sib.map(function(s){return D[s].n.replace(/\s*\(born[^)]*\)/,'').split(' ')[0]}).join(', ');
  var t=txt(L.nodes,x+14,cy+H/2+13,'\u21c4 siblings: '+clip(names,30),'spouse sibline');
  t.addEventListener('click',function(){location.hash='id='+id+'&mode=fam&reach=3'});
  var ti=el('title',{},t);ti.textContent='Open the Extended family view';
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
      if(g===0)sibLine(L,id,x,cy);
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
    bracket(L,x,cy,ys,g===0?'#a4492a':SIDE[side],1,p.pp?ys.map(function(){return true}):(p.fatherDisputed?[true]:null));
    drawNode(L,id,x,cy-H/2,{root:g===0,color:g===0?'#a4492a':SIDE[side]});
    if(g===0)sibLine(L,id,x,cy);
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
    else{
      var ys=n.kids.map(place);
      var disputed=n.kids.map(function(kid){return D[kid.id].pp||D[kid.id].fatherDisputed&&D[kid.id].f===n.id});
      cy=(ys[0]+ys[ys.length-1])/2;
      bracket(L,x,cy,ys,color,1,disputed);
    }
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

var CARD_W=150,CARD_H=58,CARD_GAP=18,FAMILY_GAP=34,LINE_GAP=54;
var GEN_STEP=148,VERT_TOP=42,VERT_PAD=12,FOLD_OFFSET=22,FORK_OFFSET=40;
var THREADS={
  paternal:'#d7a15d',
  maternal:'#b5c491',
  descendants:['#d7a15d','#b5c491','#e0a58c','#a1c4bd','#c6add3'],
  root:'#e2bc72'
};
var NAME_X=42, NAME_RIGHT=14;
function placeVerticalFamilies(parents,y,side){
  var blocks=[],left=0,previous;
  parents.forEach(function(parent){
    var children=parent.children;
    var width=children.length*(CARD_W+CARD_GAP)-CARD_GAP;
    if(previous)left+=previous.color===parent.color?FAMILY_GAP:LINE_GAP;
    var block={families:[{children:children,left:left}],offset:parent.cx-left-width/2};
    // Keep each family below its source when space allows. Pack neighboring
    // families together when their preferred positions would overlap.
    while(blocks.length&&blocks[blocks.length-1].offset>block.offset){
      var neighbor=blocks.pop();
      var a=neighbor.families.length,b=block.families.length;
      block.offset=(neighbor.offset*a+block.offset*b)/(a+b);
      block.families=neighbor.families.concat(block.families);
    }
    blocks.push(block);
    left+=width;
    previous=parent;
  });
  blocks.forEach(function(block){
    var offset=block.offset;
    if(side==='left')offset=Math.min(offset,-LINE_GAP/2-left);
    if(side==='right')offset=Math.max(offset,LINE_GAP/2);
    block.families.forEach(function(family){
      family.children.forEach(function(child,i){
        child.cx=offset+family.left+CARD_W/2+i*(CARD_W+CARD_GAP);
        child.y=y;
      });
    });
  });
}

function verticalTree(root,gens,desc){
  var initialDepth=phone.matches?1:2;
  var seen=new Set([root]);
  var generations=[];
  function build(id,depth,color){
    var person=D[id];
    var ids=desc?person.c.filter(function(child){return D[child]}):[person.f,person.m];
    var hasBranch=ids.some(Boolean);
    var canOpen=depth<gens-1;
    var isOpen=canOpen&&(collapsed[id]===false||
      (collapsed[id]!==true&&(verticalShowAll||depth<initialDepth)));
    var node={id:id,depth:depth,color:color,children:[],state:null};
    if(!generations[depth])generations[depth]=[];
    generations[depth].push(node);
    if(hasBranch){
      node.state=!canOpen?'limit':isOpen?'open':'closed';
      if(isOpen){
        ids.forEach(function(child,i){
          var branchColor=depth?color:desc?THREADS.descendants[i%THREADS.descendants.length]:
            i===0?THREADS.paternal:THREADS.maternal;
          if(desc&&seen.has(child))return;
          if(child){
            if(desc)seen.add(child);
            node.children.push(build(child,depth+1,branchColor));
          }else{
            node.children.push(unknown(depth+1,branchColor,i===0?'Father unknown':'Mother unknown'));
          }
        });
        if(!node.children.length)node.state=null;
      }
    }else if(!desc&&isOpen){
      node.children.push(unknown(depth+1,color,'Parents unknown'));
    }
    return node;
  }
  function unknown(depth,color,label){
    var node={depth:depth,color:color,label:label,children:[]};
    if(!generations[depth])generations[depth]=[];
    generations[depth].push(node);
    return node;
  }
  var rootNode=build(root,0,THREADS.root);
  var lastDepth=generations.length-1;
  rootNode.cx=0;
  rootNode.y=VERT_TOP;
  for(var row=1;row<=lastDepth;row++){
    var parents=generations[row-1].filter(function(node){return node.children.length});
    var y=VERT_TOP+row*GEN_STEP;
    if(desc||row===1){
      placeVerticalFamilies(parents,y);
    }else{
      placeVerticalFamilies(parents.filter(function(node){return node.color===THREADS.paternal}),y,'left');
      placeVerticalFamilies(parents.filter(function(node){return node.color===THREADS.maternal}),y,'right');
    }
  }
  var minX=-box.clientWidth/2,maxX=box.clientWidth/2;
  generations.forEach(function(row){
    minX=Math.min(minX,row[0].cx-CARD_W/2-VERT_PAD);
    maxX=Math.max(maxX,row[row.length-1].cx+CARD_W/2+VERT_PAD);
  });
  var w=Math.ceil(maxX-minX);
  var h=VERT_TOP+lastDepth*GEN_STEP+CARD_H+68;
  generations.forEach(function(row){
    row.forEach(function(node){node.cx-=minX});
  });
  var svg=el('svg',{class:'vertical-chart',width:w,height:h,viewBox:'0 0 '+w+' '+h,
    role:'group','aria-label':desc?'Vertical descendant tree':'Vertical ancestor tree'});
  var bands=el('g',{'aria-hidden':'true'},svg);
  for(var depth=0;depth<=lastDepth;depth++){
    var y=depth*GEN_STEP;
    if(depth%2)el('rect',{class:'vertical-band',x:0,y:y,width:w,height:GEN_STEP},bands);
    if(depth)el('path',{class:'vertical-rule',d:'M0 '+y+'H'+w},bands);
  }
  var links=el('g',{'aria-hidden':'true'},svg);
  var cards=el('g',{},svg);
  var labels=el('g',{'aria-hidden':'true','class':'vertical-labels'},svg);
  var L={svg:svg,w:w,h:h,pos:{},rootX:rootNode.cx,rootY:VERT_TOP+CARD_H/2,
    step:GEN_STEP,labels:labels,vertical:true};
  for(var g=0;g<=lastDepth;g++){
    var label=genLabel(g,desc);
    var labelY=g*GEN_STEP+14;
    var labelW=28+label.length*6;
    el('path',{class:'vertical-label-bg',
      d:'M0 '+(labelY+11)+'l6 -11h'+(labelW-12)+'l6 11-6 11H6Z'},labels);
    txt(labels,12,labelY+15,label,'vertical-label');
  }
  function render(node){
    var x=node.cx;
    if(node.children.length){
      var start=node.y+CARD_H,split=start+FORK_OFFSET;
      var known=node.children.some(function(child){return child.id});
      weaveBranch(links,'M'+x+' '+start+'V'+split,node.color,!known);
      node.children.forEach(function(child){
        var person=D[desc?child.id:node.id];
        var disputed=person&&(person.pp||person.fatherDisputed&&person.f===(desc?node.id:child.id));
        weaveBranch(links,'M'+x+' '+split+'C'+x+' '+(split+9)+' '+child.cx+' '+(child.y-10)+' '+child.cx+' '+child.y,
          child.color,!child.id,disputed);
      });
      if(known)drawSprig(links,x,start+FOLD_OFFSET,node.color);
    }
    if(node.id){
      drawVerticalCard(cards,L,node,x);
      if(node.state&&node.depth)drawVerticalBranch(cards,node,x,desc);
    }else{
      var ghostCard=el('g',{class:'node ghost vertical-ghost',
        transform:'translate('+(x-CARD_W/2)+','+node.y+')'},cards);
      el('path',{class:'card',d:ribbonOutline(CARD_W,33)},ghostCard);
      txt(ghostCard,CARD_W/2,21,node.label,'sub').setAttribute('text-anchor','middle');
    }
    node.children.forEach(render);
  }
  render(rootNode);
  return L;
}

function weaveBranch(links,d,color,unknown,disputed){
  var mark=disputed?' parentage-disputed':'';
  el('path',{class:'thread-shadow'+mark,d:d},links);
  el('path',{class:'thread'+(unknown?' thread-unknown':'')+mark,d:d,stroke:color},links);
}

function drawSprig(links,x,y,color){
  // Paired leaves mark each fork. They sit beside the fold button’s touch target.
  var leaf='M0 0q-7 -9 -17 -8q3 10 17 8Z';
  var sprig=el('g',{class:'woven-sprig',transform:'translate('+x+','+y+')',fill:color},links);
  el('path',{d:leaf,transform:'translate(-10,-1)'},sprig);
  el('path',{d:leaf,transform:'translate(10,-1) scale(-1,1)'},sprig);
}

function ribbonOutline(w,h){
  return 'M8 1H'+(w-8)+'L'+(w-1)+' 9V'+(h-9)+'L'+(w-8)+' '+(h-1)+'H8L1 '+(h-9)+'V9Z';
}

function initials(name){
  var words=name.replace(/\([^)]*\)/g,'').trim().split(/\s+/);
  return (words.length===1?words:[words[0],words[words.length-1]])
    .map(function(word){return Array.from(word)[0]||''}).join('').toUpperCase();
}

function drawVerticalCard(cards,L,node,cx){
  var id=node.id,person=D[id],np=nameParts(person);
  var x=cx-CARD_W/2,y=node.y,root=node.depth===0;
  var card=el('g',{class:'node vertical-node'+(root?' root':'')+(D[node.id]&&D[node.id].hy?' hypo':''),
    transform:'translate('+x+','+y+')',tabindex:0,role:'button',
    'aria-label':person.n+(span(person)?', '+span(person):'')},cards);
  el('path',{class:'card',d:ribbonOutline(CARD_W,CARD_H)},card);
  el('path',{class:'ribbon-stitch',d:ribbonOutline(CARD_W-8,CARD_H-8),transform:'translate(4,4)'},card);
  var cameo=el('g',{class:'woven-cameo','aria-hidden':'true'},card);
  el('ellipse',{class:'cameo-back',cx:21,cy:CARD_H/2,rx:14,ry:18,stroke:node.color},cameo);
  el('ellipse',{class:'cameo-stitch',cx:21,cy:CARD_H/2,rx:11,ry:15},cameo);
  txt(cameo,21,CARD_H/2+4,initials(np.main),'cameo-initials').setAttribute('text-anchor','middle');
  txt(card,NAME_X,24,np.main,'nm vertical-fit');
  var meta=[span(person),np.born?'n\u00e9e '+np.born:''].filter(Boolean).join(' \u00b7 ');
  if(meta||person.th||person.bp)txt(card,NAME_X,42,meta||person.th||person.bp,'sub vertical-fit');
  el('path',{class:'vertical-arrow',d:'M'+(CARD_W-12)+' 26l3 3-3 3'},card);
  var title=el('title',{},card);
  title.textContent=person.n+(span(person)?' ('+span(person)+')':'')+
    (person.bpf?'\nBorn: '+person.bpf:'');
  card.addEventListener('click',function(){sheet(id)});
  card.addEventListener('keydown',activate(function(){sheet(id)}));
  L.pos[id]=L.pos[id]||{x:x,y:y};
}

function activate(action){
  return function(event){
    if(event.key==='Enter'||event.key===' '){
      event.preventDefault();
      action();
    }
  };
}

function drawVerticalBranch(cards,node,x,desc){
  var id=node.id,state=node.state,open=state==='open',limit=state==='limit';
  var count=open?0:(desc?descCount(id):ancCount(id));
  var label=open?'\u2212':'+'+count+(limit?' \u203a':'');
  var actionLabel=limit?'Continue from':open?'Collapse branch for':'Expand branch for';
  var button=el('g',{class:'tog vertical-branch no-print',role:'button',tabindex:0,'data-person':id,
    transform:'translate('+x+','+(node.y+CARD_H+FOLD_OFFSET)+')',
    'aria-label':actionLabel+' '+D[id].n+(open?'':' ('+count+' '+(desc?'later':'earlier')+')')},cards);
  if(!limit)button.setAttribute('aria-expanded',String(open));
  var w=Math.max(26,14+label.length*7);
  el('rect',{x:-Math.max(22,w/2),y:-20,width:Math.max(44,w),height:40,fill:'transparent'},button);
  el('rect',{class:'branch-pill',x:-w/2,y:-11,width:w,height:22,rx:11,stroke:node.color},button);
  txt(button,0,4,label,'branch-text').setAttribute('text-anchor','middle');
  function action(){
    if(limit){go(id);return}
    collapsed[id]=open;
    redraw(true,id);
    var focus=box.querySelector('.vertical-branch[data-person="'+id+'"]');
    if(focus)focus.focus({preventScroll:true});
  }
  button.addEventListener('click',action);
  button.addEventListener('keydown',activate(action));
}

// The chart uses full-size text unless an individual card needs an ellipsis.
function fitVerticalText(svg){
  var available=CARD_W-NAME_X-NAME_RIGHT;
  svg.querySelectorAll('.nm.vertical-fit').forEach(function(name){
    if(name.getComputedTextLength()<=available||!name.textContent.includes(' '))return;
    var words=name.textContent.split(' '),first=words.shift();
    while(words.length>1){
      name.textContent=first+' '+words[0];
      if(name.getComputedTextLength()>available)break;
      first+=' '+words.shift();
    }
    name.textContent=first;
    name.setAttribute('y',16);
    var second=txt(name.parentNode,NAME_X,31,words.join(' '),'nm vertical-fit');
    second.setAttribute('aria-hidden','true');
    var meta=name.parentNode.querySelector('.sub');
    if(meta)meta.setAttribute('y',47);
  });
  svg.querySelectorAll('.vertical-fit').forEach(function(label){
    if(label.getComputedTextLength()<=available)return;
    var letters=Array.from(label.textContent),lo=1,hi=letters.length;
    while(lo+1<hi){
      var mid=(lo+hi)>>1;
      label.textContent=letters.slice(0,mid).join('')+'\u2026';
      if(label.getComputedTextLength()<=available)lo=mid;
      else hi=mid;
    }
    label.textContent=letters.slice(0,lo).join('')+'\u2026';
  });
}

// ---------- state, zoom, pan ----------
function readHash(){var h={};location.hash.replace(/^#/,'').split('&').forEach(function(kv){var a=kv.split('=');if(a[0])h[a[0]]=decodeURIComponent(a[1]||'')});return h}
function validGens(value){return /^[2-8]$/.test(value)}
function gensKey(){return phone.matches?'zt-gens-phone':'zt-gens-desktop'}
function generationDepth(h){
  if(validGens(h.gens))return Number(h.gens);
  try{
    var saved=localStorage.getItem(gensKey());
    if(validGens(saved))return Number(saved);
  }catch(e){}
  return phone.matches?6:8;
}
function validLayout(layout){return layout==='vertical'||layout==='sideways'}
function savedLayout(){try{return localStorage.getItem('zt-layout')}catch(e){return null}}
function layoutFor(h){
  if(validLayout(h.layout))return h.layout;
  var saved=savedLayout();
  return validLayout(saved)?saved:'vertical';
}
function go(id,layout,depth){
  var m=document.getElementById('mode').value,h=readHash();
  layout=layout||h.layout||savedLayout();
  var next='id='+id+'&mode='+m+(m==='fam'?'&reach='+(h.reach||3):'');
  var gens=depth||h.gens;
  if(validGens(gens))next+='&gens='+gens;
  if(validLayout(layout))next+='&layout='+layout;
  if(location.hash!=='#'+next)location.hash=next;
  else snapTo(id,true);
}
function positionLabels(){
  if(cur&&cur.vertical)cur.labels.setAttribute('transform','translate('+(box.scrollLeft/scale+12)+' 0)');
}
function applyScale(){if(!cur)return;cur.svg.setAttribute('width',Math.round(cur.w*scale));cur.svg.setAttribute('height',Math.round(cur.h*scale));var z=document.getElementById('zoomval');if(z)z.textContent=Math.round(scale*100)+'%';positionLabels()}
function setScale(s,cx,cy){
  s=Math.max(.25,Math.min(2,s));if(!cur||s===scale)return;
  var wr=box,k=s/scale;var px=(cx==null?wr.clientWidth/2:cx),py=(cy==null?wr.clientHeight/2:cy);
  var ax=(wr.scrollLeft+px)*k-px,ay=(wr.scrollTop+py)*k-py;scale=s;applyScale();wr.scrollLeft=ax;wr.scrollTop=ay;
}
function fitScale(){return cur?Math.max(.25,Math.min(1.2,(box.clientWidth-16)/cur.w)):1}
function startScale(){
  if(cur.vertical)return Math.max(.8,Math.min(1,box.clientWidth/(2*CARD_W+CARD_GAP+2*VERT_PAD)));
  return Math.min(1,Math.max(fitScale(),box.clientWidth<700?.7:.75));
}
function redraw(keep,anchor){
  var h=readHash(),id=(h.id&&D[h.id])?h.id:window.TREE_ROOT,mode=h.mode||'anc';
  var gens=generationDepth(h);
  var vertical=layoutFor(h)==='vertical';
  [].forEach.call(document.querySelectorAll('.startchip'),function(b){b.classList.toggle('on',b.getAttribute('data-id')===id)});
  document.getElementById('who').value=id;document.getElementById('mode').value=mode;document.getElementById('gens').value=String(gens);
  var fv=document.getElementById('famview'),ts=document.getElementById('treeshell');
  document.body.classList.toggle('fam-mode',mode==='fam');
  document.body.classList.toggle('vertical-mode',vertical&&mode!=='fam');
  syncLayout(vertical);
  if(mode==='fam'){
    cur=null;
    if(ts)ts.hidden=true;if(fv){fv.hidden=false;if(window.renderFamily)window.renderFamily(fv,id,parseInt(h.reach||'3',10))}
    syncSeg(mode);if(!keep)window.scrollTo(0,0);return;
  }
  if(fv)fv.hidden=true;if(ts)ts.hidden=false;
  var sl=box.scrollLeft,st=box.scrollTop,old=anchor&&cur&&cur.pos[anchor];
  box.innerHTML='';
  if(!id){box.innerHTML='<p class="muted" style="padding:1rem">No people published yet.</p>';return}
  cur=vertical?verticalTree(id,gens,mode==='desc'):mode==='desc'?descendants(id,gens):pedigree(id,gens);
  cur.gens=gens;
  box.appendChild(cur.svg);
  if(vertical)fitVerticalText(cur.svg);
  document.getElementById('expall').textContent=vertical&&verticalShowAll&&
    !Object.values(collapsed).includes(true)?'Collapse all':'Expand all';
  syncSeg(mode);
  var lg=document.getElementById('legend');if(lg)lg.className='legend no-print mode-'+mode;
  var parentageKey=document.getElementById('parentage-key');
  if(parentageKey)parentageKey.hidden=!cur.svg.querySelector('.parentage-disputed');
  if(keep){
    applyScale();
    var next=anchor&&cur.pos[anchor];
    box.scrollLeft=sl+(old&&next?(next.x-old.x)*scale:0);
    box.scrollTop=st+(old&&next?(next.y-old.y)*scale:0);
  }else{
    scale=startScale();applyScale();
    if(vertical){box.scrollLeft=Math.max(0,cur.rootX*scale-box.clientWidth/2);box.scrollTop=0}
    else{box.scrollLeft=0;box.scrollTop=Math.max(0,cur.rootY*scale-box.clientHeight/2)}
  }
  positionLabels();
}
function syncLayout(vertical){
  document.querySelectorAll('[data-layout]').forEach(function(button){
    button.setAttribute('aria-pressed',String(button.dataset.layout===(vertical?'vertical':'sideways')));
  });
  ['fprev','fnext'].forEach(function(id,i){
    var button=document.getElementById(id);
    button.textContent=vertical?(i?'↓':'↑'):(i?'›':'‹');
    button.setAttribute('aria-label',i?'Next generation':'Previous generation');
  });
}
function syncSeg(mode){
  [].forEach.call(document.querySelectorAll('#modeseg button'),function(b){b.classList.toggle('on',b.getAttribute('data-mode')===mode)});
}
function snapTo(id,smooth){
  if(!cur)return;var p=cur.pos[id]||cur.pos[readHash().id]||{x:PAD,y:cur.rootY-H/2};
  if(cur.vertical){
    var isRoot=p.y===VERT_TOP;
    box.scrollTo({left:(p.x+CARD_W/2)*scale-box.clientWidth/2,
      top:isRoot?0:(p.y+CARD_H/2)*scale-box.clientHeight/2,behavior:smooth?'smooth':'auto'});
    return;
  }
  var l=Math.max(0,(p.x-PAD)*scale),t=Math.max(0,(p.y+H/2)*scale-box.clientHeight/2);
  box.scrollTo({left:l,top:t,behavior:smooth?'smooth':'auto'});
}
function stepGeneration(dir){
  if(!cur)return;
  var step=dir*(cur.vertical?cur.step:W+GAPX)*scale;
  box.scrollBy({left:cur.vertical?0:step,top:cur.vertical?step:0,behavior:'smooth'});
}
var sheetEl=document.getElementById('sheet');
function sheet(id){
  if(!sheetEl)return;var p=D[id];
  var sp=span(p),bp=p.bpf?'Born: '+p.bpf+(p.bpt?' \u00b7 '+p.bpt:''):'Birth place unknown';
  var h=document.getElementById('sheetbody'),nm=nameParts(p);
  function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
  var par=[p.f,p.m].filter(Boolean).map(function(x){
    return esc(D[x].n.replace(/\s*\(born[^)]*\)/,''))+(p.pp?' (possible)':(p.fatherDisputed&&x===p.f?' (disputed)':''));
  }).join(' & ');
  h.innerHTML='<h3>'+esc(nm.main)+'</h3>'+(p.th?'<p class="th" lang="th">'+esc(p.th)+'</p>':'')+'<p class="muted">'+esc([sp,nm.born?'n\u00e9e '+nm.born:''].filter(Boolean).join(' \u00b7 '))+'</p><p>'+esc(bp)+'</p>'+(par?'<p class="muted small">Parents: '+par+'</p>':'')+
   (p.st?'<div class="sheetstory"><span class="badge '+({confirmed:'c-confirmed',probable:'c-probable'}[p.stc]||'c-lead')+'">'+esc(p.stc||'story')+'</span>'+esc(p.st)+'<br><a href="people/'+id+'.html#story">Read more</a></div>':'')+
   '<div class="sheetbtns"><a class="btn primary" href="people/'+id+'.html">Open page</a><button class="btn" data-a="go">Centre here</button><button class="btn" data-a="anc">Ancestors</button><button class="btn" data-a="desc">Descendants</button></div>';
  [].forEach.call(h.querySelectorAll('button'),function(b){b.addEventListener('click',function(){
    var a=b.getAttribute('data-a');sheetEl.hidden=true;
    if(a==='anc'||a==='desc'){document.getElementById('mode').value=a}
    go(id)})});
  sheetEl.hidden=false;
}
function bind(){
  [].forEach.call(document.querySelectorAll('.startchip'),function(b){b.addEventListener('click',function(){document.getElementById('who').value=b.getAttribute('data-id');go(b.getAttribute('data-id'))})});
  var sx=document.getElementById('sheetx');if(sx)sx.addEventListener('click',function(){sheetEl.hidden=true});
  if(sheetEl)sheetEl.addEventListener('click',function(e){if(e.target===sheetEl)sheetEl.hidden=true});
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&sheetEl)sheetEl.hidden=true});
  [].forEach.call(document.querySelectorAll('#modeseg button'),function(b){b.addEventListener('click',function(){document.getElementById('mode').value=b.getAttribute('data-mode');go(document.getElementById('who').value)})});
  document.querySelectorAll('[data-layout]').forEach(function(button){
    button.addEventListener('click',function(){
      var layout=button.dataset.layout;
      try{localStorage.setItem('zt-layout',layout)}catch(e){}
      if(sheetEl)sheetEl.hidden=true;
      go(document.getElementById('who').value,layout);
    });
  });
  var fb=function(id,f){var e=document.getElementById(id);if(e)e.addEventListener('click',f)};
  fb('fzin',function(){setScale(scale*1.25)});fb('fzout',function(){setScale(scale/1.25)});fb('ffit',function(){setScale(fitScale())});
  fb('fsnap',function(){snapTo(readHash().id||window.TREE_ROOT,true)});fb('fprev',function(){stepGeneration(-1)});fb('fnext',function(){stepGeneration(1)});
  ['who','mode'].forEach(function(i){document.getElementById(i).addEventListener('change',function(){go(document.getElementById('who').value)})});
  document.getElementById('gens').addEventListener('change',function(event){
    var depth=event.currentTarget.value;
    try{localStorage.setItem(gensKey(),depth)}catch(e){}
    go(document.getElementById('who').value,null,depth);
  });
  window.addEventListener('hashchange',function(){if(location.hash&&!/(^|[#&])id=/.test(location.hash))return;collapsed={};verticalShowAll=true;redraw(false)});
  box.addEventListener('scroll',positionLabels,{passive:true});
  var resizeTimer;
  window.addEventListener('resize',function(){
    clearTimeout(resizeTimer);
    resizeTimer=setTimeout(function(){
      if(!cur)return;
      var id=document.getElementById('who').value;
      var h=readHash();
      if(cur.vertical!==(layoutFor(h)==='vertical')||cur.gens!==generationDepth(h))redraw(false);
      else if(cur.vertical)redraw(true,id);
    },100);
  });
  var b=function(id,f){var e=document.getElementById(id);if(e)e.addEventListener('click',f)};
  b('zin',function(){setScale(scale*1.2)});b('zout',function(){setScale(scale/1.2)});
  b('zfit',function(){setScale(fitScale())});b('z100',function(){setScale(1)});
  b('expall',function(){
    verticalShowAll=!cur.vertical||!verticalShowAll||Object.values(collapsed).includes(true);
    collapsed={};
    redraw(true,document.getElementById('who').value);
  });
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
if(D&&box){
  bind();redraw(false);
  if(window.bindTreePoster)window.bindTreePoster(D,nameParts,span,genLabel,placeVerticalFamilies,CARD_W);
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
  var pts=JSON.parse(m.getAttribute('data-points')||'[]'),info=document.getElementById('mapinfo');
  if(!pts.length){m.innerHTML='<p class="muted" style="padding:1.2rem">No mappable places yet.</p>';return}
  var lo=Math.min.apply(0,pts.map(function(p){return p.lon})),hi=Math.max.apply(0,pts.map(function(p){return p.lon}));
  var la=Math.min.apply(0,pts.map(function(p){return p.lat})),lb=Math.max.apply(0,pts.map(function(p){return p.lat}));
  var padx=Math.max(6,(hi-lo)*.15),pady=Math.max(4,(lb-la)*.15);lo-=padx;hi+=padx;la-=pady;lb+=pady;
  var vb=null,sel=null;
  function render(){
    var w=Math.max(300,m.clientWidth||360),narrow=w<600;
    var h=Math.round(Math.min(narrow?460:600,Math.max(narrow?300:260,w*(lb-la)/(hi-lo))));
    var sx=function(x){return (x-lo)/(hi-lo)*w},sy=function(y){return (lb-y)/(lb-la)*h};
    if(!vb)vb={x:0,y:0,w:w,h:h,z:1};
    m.innerHTML='';
    var svg=el('svg',{viewBox:vb.x+' '+vb.y+' '+vb.w+' '+vb.h,role:'img','aria-label':'Map of places'});
    var k=vb.w/w; // viewBox units per screen px, so markers keep their on-screen size
    var step=(hi-lo)>60?20:(hi-lo)>20?5:1;
    for(var x=Math.ceil(lo/step)*step;x<=hi;x+=step){el('line',{class:'grat',x1:sx(x),x2:sx(x),y1:-2000,y2:2000,'stroke-width':.6*k},svg)}
    for(var y=Math.ceil(la/step)*step;y<=lb;y+=step){el('line',{class:'grat',y1:sy(y),y2:sy(y),x1:-2000,x2:3000,'stroke-width':.6*k},svg)}
    LAND.forEach(function(poly){el('polygon',{class:'land',points:poly.map(function(c){return sx(c[0])+','+sy(c[1])}).join(' '),'stroke-width':.7*k},svg)});
    pts.forEach(function(p){
      var a=el('g',{class:'pin'+(sel===p?' sel':''),tabindex:0,role:'button','aria-label':p.name+', '+p.n+' people'},svg),cx=sx(p.lon),cy=sy(p.lat),r=(narrow?9:7+Math.min(p.n,6))*k;
      el('circle',{cx:cx,cy:cy,r:Math.max(r,20*k),fill:'transparent'},a); // 40px tap target
      el('circle',{cx:cx,cy:cy,r:r,fill:sel===p?'#7a4a32':'#a4492a','fill-opacity':.85,stroke:'#fff','stroke-width':1.5*k},a);
      if(p.n>1&&narrow){var t0=el('text',{x:cx,y:cy+3.5*k,'text-anchor':'middle',class:'cnt','font-size':10*k},a);t0.textContent=p.n}
      if((narrow?vb.z>=8:vb.z>=2.5)||sel===p){var right=cx>(vb.x+vb.w*0.6);var t=el('text',{x:cx+(right?-(r+4*k):(r+4*k)),y:cy+4*k,'text-anchor':right?'end':'start','font-size':11*k},a);t.textContent=p.name.split(',')[0]+' ('+p.n+')'}
      var pick=function(e){e.stopPropagation();sel=p;if(info)info.innerHTML='<b>'+p.name.replace(/&/g,'&amp;').replace(/</g,'&lt;')+'</b> &mdash; '+p.n+' event'+(p.n===1?'':'s')+' &middot; <a href="#'+p.id+'">See who</a>';render()};
      a.addEventListener('click',pick);a.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();pick(e)}});
    });
    m.appendChild(svg);m.classList.toggle('zoomed',vb.z>1);
    m._w=w;m._h=h;
  }
  function zoom(f,cxp,cyp){
    var w=m._w,h=m._h,nz=Math.max(1,Math.min(16,vb.z*f));f=nz/vb.z;if(f===1)return;
    var fx=cxp==null?.5:cxp,fy=cyp==null?.5:cyp,nw=vb.w/f,nh=vb.h/f;
    vb={x:vb.x+(vb.w-nw)*fx,y:vb.y+(vb.h-nh)*fy,w:nw,h:nh,z:nz};
    if(nz===1)vb={x:0,y:0,w:w,h:h,z:1};render();
  }
  function fitTo(l0,l1,a0,a1){
    var w=m._w,h=m._h,sx=function(x){return (x-lo)/(hi-lo)*w},sy=function(y){return (lb-y)/(lb-la)*h};
    var x0=sx(l0),x1=sx(l1),y0=sy(a1),y1=sy(a0),bw=x1-x0,bh=y1-y0,asp=w/h;
    if(bw/bh<asp){var nw=bh*asp;x0-=(nw-bw)/2;bw=nw}else{var nh=bw/asp;y0-=(nh-bh)/2;bh=nh}
    vb={x:x0,y:y0,w:bw,h:bh,z:w/bw};render();
  }
  var REG=[['Australia',112,155,-44,-9],['New Zealand',165,179,-48,-34],['UK & Ireland',-11,2.5,49.5,59],['Europe',3,30,43,57]];
  var rg=document.createElement('div');rg.className='regions no-print';
  function addReg(name,fn){var b=document.createElement('button');b.className='btn';b.type='button';b.textContent=name;b.addEventListener('click',function(){[].forEach.call(rg.children,function(x){x.classList.remove('on')});fn();b.classList.add('on')});rg.appendChild(b)}
  addReg('All',function(){vb=null;render()});
  REG.forEach(function(r){if(pts.some(function(p){return p.lon>=r[1]&&p.lon<=r[2]&&p.lat>=r[3]&&p.lat<=r[4]}))addReg(r[0],function(){fitTo(r[1],r[2],r[3],r[4])})});
  if(rg.children.length>2){rg.firstChild.classList.add('on');var sh=m.parentNode;sh.parentNode.insertBefore(rg,sh.nextSibling)}
  var bz=function(id,f){var e=document.getElementById(id);if(e)e.addEventListener('click',f)};
  bz('mzin',function(){zoom(2)});bz('mzout',function(){zoom(.5)});bz('mreset',function(){vb=null;render()});
  // drag to pan (when zoomed)
  var dr=null;
  m.addEventListener('pointerdown',function(e){if(vb.z<=1||e.target.closest('.pin'))return;dr={x:e.clientX,y:e.clientY,vx:vb.x,vy:vb.y};m.setPointerCapture(e.pointerId)});
  m.addEventListener('pointermove',function(e){if(!dr)return;var k=vb.w/m._w;vb.x=dr.vx-(e.clientX-dr.x)*k;vb.y=dr.vy-(e.clientY-dr.y)*k;m.querySelector('svg').setAttribute('viewBox',vb.x+' '+vb.y+' '+vb.w+' '+vb.h)});
  var ed=function(){dr=null};m.addEventListener('pointerup',ed);m.addEventListener('pointercancel',ed);
  m.addEventListener('wheel',function(e){if(e.ctrlKey||e.metaKey){e.preventDefault();var r=m.getBoundingClientRect();zoom(e.deltaY<0?1.3:1/1.3,(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height)}},{passive:false});
  var lastW=0;window.addEventListener('resize',function(){var w=m.clientWidth;if(Math.abs(w-lastW)>30){lastW=w;vb=null;render()}});
  render();lastW=m._w;
};
})();
