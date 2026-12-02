// Client-side search (works from file:// as well as a web server)
(function(){
  var q=document.getElementById('q'),box=document.getElementById('results');
  if(!q||!window.SEARCH_INDEX)return;
  var root=window.SITE_ROOT||'';
  function esc(s){return s.replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
  q.addEventListener('input',function(){
    var t=q.value.trim().toLowerCase();
    if(t.length<2){box.hidden=true;return}
    var words=t.split(/\s+/);
    var hits=window.SEARCH_INDEX.filter(function(p){return words.every(function(w){return p.t.indexOf(w)>-1})}).slice(0,12);
    box.innerHTML=hits.length?hits.map(function(p){return '<a href="'+root+'people/'+p.id+'.html"><span>'+esc(p.name)+'</span><span>'+esc(p.span)+'</span></a>'}).join(''):'<div class="none">No matches</div>';
    box.hidden=false;
  });
  document.addEventListener('click',function(e){if(!e.target.closest('.sbox'))box.hidden=true});
  q.addEventListener('keydown',function(e){if(e.key==='Escape'){box.hidden=true;q.blur()}if(e.key==='Enter'){var a=box.querySelector('a');if(a)location.href=a.href}});
})();
