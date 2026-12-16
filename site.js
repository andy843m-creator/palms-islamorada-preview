(function(){
var b=document.getElementById('menubtn'),n=document.getElementById('nav');
if(b){b.addEventListener('click',function(){var o=n.classList.toggle('open');b.setAttribute('aria-expanded',o)})}
var lb=document.getElementById('lightbox');
if(lb){var im=lb.querySelector('img'),p=lb.querySelector('p');
document.querySelectorAll('.gallery button').forEach(function(x){x.addEventListener('click',function(){im.src=x.dataset.full;im.alt=x.dataset.cap;p.textContent=x.dataset.cap;lb.classList.add('on')})});
lb.addEventListener('click',function(){lb.classList.remove('on')});
document.addEventListener('keydown',function(e){if(e.key==='Escape')lb.classList.remove('on')})}
})();
(function(){
var chips=document.getElementById('chips');if(!chips)return;
var secs=[].slice.call(document.querySelectorAll('.tsec')),cnt=document.getElementById('count');
function apply(f){
 [].forEach.call(chips.querySelectorAll('.chip'),function(c){var on=c.dataset.filter===f;c.classList.toggle('on',on);c.setAttribute('aria-pressed',on)});
 var total=0;
 secs.forEach(function(s){
  var cards=[].slice.call(s.querySelectorAll('.spot')),vis=0;
  cards.forEach(function(c){var show=f==='all'||f===s.dataset.cat||(f==='fav'&&c.dataset.fav==='1');c.hidden=!show;if(show)vis++});
  var isFavSec=s.dataset.cat==='fav';
  s.hidden=isFavSec?(f!=='fav'&&f!=='all'):(vis===0);
  total+=vis;
 });
 if(cnt)cnt.textContent='Showing '+total+' place'+(total===1?'':'s')+'.';
}
chips.addEventListener('click',function(e){var b=e.target.closest('.chip');if(b)apply(b.dataset.filter)});
apply('all');
})();
(function(){
var f=document.getElementById('gfilter'),g=document.getElementById('gallery');if(!f||!g)return;
var items=[].slice.call(g.querySelectorAll('button')),cnt=document.getElementById('gcount');
function apply(c){
 [].forEach.call(f.querySelectorAll('.chip'),function(b){var on=b.dataset.filter===c;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
 var n=0;items.forEach(function(b){var show=c==='all'||b.dataset.cat===c;b.hidden=!show;if(show)n++});
 if(cnt)cnt.textContent='Showing '+n+' photo'+(n===1?'':'s')+'.';
}
f.addEventListener('click',function(e){var b=e.target.closest('.chip');if(b)apply(b.dataset.filter)});
apply('all');
})();
(function(){var g=document.getElementById('vgrid');if(!g)return;var q=document.getElementById('vsearch'),cat='all',none=document.getElementById('vnone');
function f(){var t=(q.value||'').toLowerCase(),n=0;g.querySelectorAll('.vcard').forEach(function(c){var ok=(cat==='all'||c.dataset.cats.indexOf(cat)>-1)&&(!t||c.textContent.toLowerCase().indexOf(t)>-1);c.hidden=!ok;if(ok)n++});none.hidden=n>0}
q.addEventListener('input',f);document.querySelectorAll('.chip').forEach(function(b){b.addEventListener('click',function(){document.querySelectorAll('.chip').forEach(function(x){x.classList.remove('on')});b.classList.add('on');cat=b.dataset.cat;f()})});
document.querySelectorAll('[aria-disabled="true"]').forEach(function(a){a.addEventListener('click',function(e){e.preventDefault()})})})();
(function(){var g=document.getElementById('vgrid'),sel=document.getElementById('vsort');if(!g||!sel)return;var orig=[].slice.call(g.children);
sel.addEventListener('change',function(){var c=orig.slice();function v(a,k){var r=a.querySelector('.vrating');return r?parseFloat(r.dataset[k])||0:0}
if(sel.value==='rating')c.sort(function(a,b){return v(b,'rating')-v(a,'rating')||v(b,'reviews')-v(a,'reviews')});
else if(sel.value==='reviews')c.sort(function(a,b){return v(b,'reviews')-v(a,'reviews')});
c.forEach(function(x){g.appendChild(x)})})})();
/* Great Catches banner: "N new fishing photos this week" (hidden when the count is 0) */
(function(){
var b=document.getElementById('gc-banner'); if(!b) return;
fetch('data/catches.json',{cache:'no-cache'}).then(function(r){return r.json();}).then(function(d){
 var n=parseInt(d&&d.new_this_week,10)||0; if(n<1) return;
 var txt=n+' new fishing photo'+(n===1?'':'s')+' this week';
 b.innerHTML='<span aria-hidden="true">🎣</span> <strong>'+txt+'</strong> in Great Catches. <a href="fishing.html#great-catches">See the photos</a>';
 b.hidden=false;
}).catch(function(){});
})();
