// Site behaviour: menu, instant search, filters, collapsible sections, offline worker. Vanilla JS.
(function(){
var root=window.SITE_ROOT||'';
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}

// ---- hamburger menu ----
var bg=document.getElementById('burger'),nav=document.getElementById('nav');
if(bg&&nav){
  bg.addEventListener('click',function(e){e.stopPropagation();var o=document.body.classList.toggle('menu-open');bg.setAttribute('aria-expanded',o?'true':'false')});
  document.addEventListener('click',function(e){if(document.body.classList.contains('menu-open')&&!e.target.closest('#nav,#burger')){document.body.classList.remove('menu-open');bg.setAttribute('aria-expanded','false')}});
  document.addEventListener('keydown',function(e){if(e.key==='Escape'){document.body.classList.remove('menu-open');bg.setAttribute('aria-expanded','false')}});
}

// ---- search ----
var IDX=window.SEARCH_INDEX||[];
function search(t,limit){
  t=t.trim().toLowerCase();if(t.length<2)return null;
  var words=t.split(/\s+/),out=[];
  for(var i=0;i<IDX.length;i++){
    var p=IDX[i],ok=true,sc=0,nm=p.name.toLowerCase();
    for(var j=0;j<words.length;j++){var w=words[j];
      if(p.t.indexOf(w)<0){ok=false;break}
      if(nm.indexOf(w)===0||nm.indexOf(' '+w)>-1)sc+=3;else if(nm.indexOf(w)>-1)sc+=2;else sc+=1}
    if(ok)out.push([sc,i])}
  out.sort(function(a,b){return b[0]-a[0]||a[1]-b[1]});
  return {n:out.length,hits:out.slice(0,limit).map(function(x){return IDX[x[1]]})};
}
function hl(name,t){
  var s=esc(name);t.trim().toLowerCase().split(/\s+/).forEach(function(w){if(w.length<2)return;
    var re=new RegExp('('+w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+')','ig');s=s.replace(re,'<mark>$1</mark>')});return s}
var q=document.getElementById('q'),box=document.getElementById('results');
if(q&&box&&IDX.length){
  var timer=null;
  q.addEventListener('input',function(){
    clearTimeout(timer);timer=setTimeout(function(){
      var r=search(q.value,8);if(!r){box.hidden=true;return}
      box.innerHTML=r.hits.length?r.hits.map(function(p){return '<a href="'+root+'people/'+p.id+'.html"><span>'+hl(p.name,q.value)+'</span><span>'+esc(p.span)+'</span></a>'}).join('')+(r.n>r.hits.length?'<a class="more" href="'+root+'search.html?q='+encodeURIComponent(q.value)+'"><span>See all '+r.n+' results</span><span>&rsaquo;</span></a>':''):'<div class="none">No matches</div>';
      box.hidden=false},40)});
  document.addEventListener('click',function(e){if(!e.target.closest('.sbox'))box.hidden=true});
  q.addEventListener('keydown',function(e){if(e.key==='Escape'){box.hidden=true;q.blur()}if(e.key==='Enter'){e.preventDefault();var a=box.querySelector('a');if(a&&!box.hidden)location.href=a.href;else if(q.value.trim())location.href=root+'search.html?q='+encodeURIComponent(q.value)}});
}
var sq=document.getElementById('sq'),sres=document.getElementById('sres'),sc=document.getElementById('scount');
if(sq&&sres){
  var m=/[?&]q=([^&]*)/.exec(location.search);if(m)sq.value=decodeURIComponent(m[1].replace(/\+/g,' '));
  var draw=function(){var r=search(sq.value,60);
    if(!r){sres.innerHTML='';sc.textContent='Type at least two letters. Try a surname, a town, or a year.';return}
    sc.textContent=r.n?(r.n+' result'+(r.n===1?'':'s')+(r.n>r.hits.length?' (showing '+r.hits.length+')':'')):'No matches. Try fewer letters or another spelling.';
    sres.innerHTML=r.hits.map(function(p){return '<li><a href="'+root+'people/'+p.id+'.html"><b>'+hl(p.name,sq.value)+'</b><span>'+esc(p.span)+(p.bp?' &middot; b. '+esc(p.bp):'')+'</span></a></li>'}).join('')};
  var t2=null;sq.addEventListener('input',function(){clearTimeout(t2);t2=setTimeout(function(){draw();try{history.replaceState(null,'',sq.value.trim()?'?q='+encodeURIComponent(sq.value.trim()):location.pathname)}catch(e){}},40)});
  draw();if(!sq.value&&window.matchMedia&&matchMedia('(pointer:fine)').matches)sq.focus();
}

// ---- list filters (people, surnames, places) ----
document.querySelectorAll('input[data-filter]').forEach(function(inp){
  var items=[].slice.call(document.querySelectorAll(inp.getAttribute('data-filter'))),none=inp.parentNode.querySelector('.nores');
  inp.addEventListener('input',function(){
    var t=inp.value.trim().toLowerCase(),n=0;
    items.forEach(function(el){var hit=!t||(el.getAttribute('data-t')||el.textContent).toLowerCase().indexOf(t)>-1;el.hidden=!hit;if(hit)n++});
    if(none)none.hidden=n>0||!t;
  });
});

// ---- collapsible person sections: open the one holding a #link; open all to print ----
function openFor(){var h=location.hash.slice(1);if(!h)return;var t=document.getElementById(h);if(!t)return;var d=t.closest('details');if(d){d.open=true;setTimeout(function(){t.scrollIntoView({block:'center'})},30)}}
window.addEventListener('hashchange',openFor);openFor();
window.addEventListener('beforeprint',function(){document.querySelectorAll('details.fold').forEach(function(d){d.dataset.was=d.open?'1':'0';d.open=true})});
window.addEventListener('afterprint',function(){document.querySelectorAll('details.fold').forEach(function(d){d.open=d.dataset.was==='1'})});
// on wide screens keep every section open
if(window.matchMedia&&matchMedia('(min-width:981px)').matches)document.querySelectorAll('details.fold').forEach(function(d){d.open=true});

// Open the recorded route without changing the default family view.
var actions=document.querySelector('article.person .actions');
if(actions){
  var family=actions.querySelector('a[href*="mode=fam"]');
  if(family){
    var trail=family.cloneNode(false);
    trail.href=family.href+'&path=1';
    trail.textContent=family.href.indexOf('id=P0001&')!==-1?'Family links':'Connection to Zac';
    family.insertAdjacentElement('afterend',trail);
  }
}

// ---- offline: register the service worker (needs https or localhost) ----
if('serviceWorker' in navigator&&/^https?:$/.test(location.protocol)){
  window.addEventListener('load',function(){navigator.serviceWorker.register(root+'sw.js').catch(function(){})});
}
})();
