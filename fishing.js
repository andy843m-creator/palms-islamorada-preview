(function(){
function e(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function tides(a){return a.length?a.map(function(t){return '<li><strong>'+t.type+'</strong> '+e(t.time)+' <span class="small">('+t.ft.toFixed(1)+' ft)</span></li>';}).join(''):'<li>Not available</li>';}
var IMG={backcountry:['keys-islamorada-sunset.jpg','Sunset over the Islamorada backcountry'],flats:['ocean-pier-turquoise-water.jpg','Clear turquoise shallows'],reef:['alligator-reef-lighthouse-aerial.jpg','Alligator Reef Lighthouse from the air'],offshore:['boat-at-lighthouse.jpg','Boat near the reef lighthouse']};
var ICO={backcountry:'\u{1F33F}',flats:'\u{1F3A3}',reef:'\u{1F420}',offshore:'\u{1F41F}'};
fetch('data/fishing.json',{cache:'no-cache'}).then(function(r){return r.json();}).then(function(d){
 var R=d.report||{cards:[],conditions:{},wind_days:[]}, c=R.conditions;
 document.getElementById('cards').innerHTML=R.cards.map(function(k){var im=IMG[k.key];return '<article class="fr-card fr-'+k.key+'"><img src="images/web/'+im[0]+'" alt="'+im[1]+'" loading="lazy"><div class="fr-card-b"><h3><span aria-hidden="true">'+ICO[k.key]+'</span> '+e(k.title)+'</h3><p>'+e(k.text)+'</p><h4>Top species</h4><ul class="fr-sp">'+k.species.map(function(x){return '<li><span class="nm">'+e(x.name)+(x.note?' <small>('+e(x.note)+')</small>':'')+'</span><span class="pill p-'+x.rating.toLowerCase()+'">'+e(x.rating)+'</span></li>';}).join('')+'</ul></div></article>';}).join('');
 var L=[['Water temp',c.water],['Winds',c.wind_trend?(c.wind_trend.charAt(0).toUpperCase()+c.wind_trend.slice(1)+' this week; today '+c.wind_now):null],['Seas nearshore',c.seas_near],['Seas offshore',c.seas_off],['Moon',c.moon],['Tides',c.tides]];
 document.getElementById('cond').innerHTML=L.filter(function(x){return x[1];}).map(function(x){return '<li><strong>'+x[0]+':</strong> '+e(x[1])+'</li>';}).join('');
 if(c.wind_trend)document.getElementById('outlook-h').textContent='Outlook: winds '+c.wind_trend;
 document.getElementById('outlook').textContent=c.outlook||'';
 document.getElementById('windbar').innerHTML=R.wind_days.map(function(w){return '<div><b>'+e(w.day)+'</b><span>'+w.wind_kt+' kt</span><i>'+e(w.dir)+'</i></div>';}).join('');
 document.getElementById('updated').innerHTML='<br><strong>Last updated:</strong> '+e(d.generated_label)+'.';
 var w=d.water_temp, t=d.days[0];
 document.getElementById('now').innerHTML='<div class="fr-stat"><span>Moon today</span><b>'+e(t.moon.phase)+'</b><i>'+t.moon.illumination+'% lit</i></div>'+
  (w?'<div class="fr-stat"><span>Water temp</span><b>'+w.f.toFixed(0)+'&deg;F</b><i>'+e(w.station)+', '+e(w.time)+'</i></div>':'')+
  '<div class="fr-stat"><span>Sunrise / sunset</span><b>'+e(t.sunrise)+'</b><i>Sunset '+e(t.sunset)+'</i></div>';
 document.getElementById('days').innerHTML=d.days.map(function(x){var s=x.solunar;return '<article class="fr-day"><h3>'+e(x.label)+' <span class="fr-rate fr-'+s.rating.toLowerCase()+'">'+e(s.rating)+'</span></h3>'+
  '<p class="fr-meta">Sun '+e(x.sunrise)+' &ndash; '+e(x.sunset)+' &middot; '+e(x.moon.phase)+', '+x.moon.illumination+'% &middot; Moonrise '+e(x.moon.rise||'none')+', moonset '+e(x.moon.set||'none')+'</p>'+
  '<div class="fr-cols"><div><h4>Tides, oceanside</h4><ul>'+tides(x.tides_ocean)+'</ul></div><div><h4>Tides, bayside</h4><ul>'+tides(x.tides_bay)+'</ul></div>'+
  '<div><h4>Solunar (estimate)</h4><p><strong>Major:</strong> '+(s.major.map(e).join(', ')||'none')+'</p><p><strong>Minor:</strong> '+(s.minor.map(e).join(', ')||'none')+'</p></div></div></article>';}).join('');
 document.getElementById('marine').innerHTML=d.marine.map(function(z){return '<div class="fr-zone"><h3>'+e(z.name)+' <span class="small">('+e(z.zone)+')</span></h3>'+z.periods.slice(0,4).map(function(p){return '<p><strong>'+e(p.name)+':</strong> '+e(p.text)+'</p>';}).join('')+'</div>';}).join('')||'<p>Marine forecast not available. See weather.gov.</p>';
}).catch(function(){document.getElementById('updated').textContent=' The latest data could not be loaded.';});
})();

/* ---------- Great Catches: gallery, lightbox, upload form ---------- */
(function(){
function e(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
var grid=document.getElementById('gc-grid'); if(!grid) return;
function getJSON(u){return fetch(u,{cache:'no-cache'}).then(function(r){if(!r.ok)throw new Error(r.status);return r.json();});}
function safeUrl(u){return /^https:\/\/res\.cloudinary\.com\//.test(String(u||''))?u:'';}

/* Gallery */
Promise.all([getJSON('data/catches.json').catch(function(){return null;}), getJSON('data/catches-hidden.json').catch(function(){return {hidden:[]};})]).then(function(res){
 var d=res[0], hidden=((res[1]&&res[1].hidden)||[]).map(String);
 if(!d||!Array.isArray(d.photos)) return;
 var photos=d.photos.filter(function(p){return p&&safeUrl(p.photo)&&hidden.indexOf(String(p.id))<0;});
 if(!photos.length) return; /* keep the labeled EXAMPLE tiles */
 grid.innerHTML=photos.map(function(p,i){
  var who=p.angler||'Anonymous', title=p.species||'Great catch';
  var alt=title+' photo shared by '+who+(p.date_label?', '+p.date_label:'');
  return '<figure class="gc-card"><button type="button" class="gc-open" data-i="'+i+'" aria-label="Enlarge: '+e(alt)+'"><img src="'+e(safeUrl(p.photo))+'" alt="'+e(alt)+'" loading="lazy"></button>'+
   '<figcaption><strong>'+e(title)+'</strong><span>'+e(who)+(p.date_label?' &middot; '+e(p.date_label):'')+'</span>'+(p.caption?'<em>'+e(p.caption)+'</em>':'')+'</figcaption></figure>';
 }).join('');
 grid.classList.add('gc-live');
 var st=document.getElementById('gc-status');
 if(st) st.textContent=photos.length+(photos.length===1?' photo':' photos')+' shared by Palms owners and guests. Tap or click a photo to see it larger.'+(d.generated_label?' Gallery last updated '+d.generated_label+'.':'');
 setupLightbox(photos);
});

/* Lightbox */
function setupLightbox(photos){
 var lb=document.getElementById('gc-lightbox'); if(!lb) return;
 var img=lb.querySelector('img'), cap=lb.querySelector('p'), close=document.getElementById('gc-lb-close'), last=null, idx=0;
 function show(i){
  idx=(i+photos.length)%photos.length; var p=photos[idx];
  img.src=safeUrl(p.full)||safeUrl(p.photo);
  var bits=[p.species||'Great catch', p.angler||'Anonymous']; if(p.date_label) bits.push(p.date_label);
  img.alt=bits.join(', ');
  cap.textContent=bits.join(' · ')+(p.caption?' — '+p.caption:'')+(photos.length>1?'  ('+(idx+1)+' of '+photos.length+')':'');
 }
 function open(i,btn){last=btn;show(i);lb.hidden=false;lb.classList.add('on');document.body.style.overflow='hidden';close.focus();}
 function shut(){lb.classList.remove('on');lb.hidden=true;document.body.style.overflow='';if(last)last.focus();}
 grid.querySelectorAll('.gc-open').forEach(function(b){b.addEventListener('click',function(){open(+b.dataset.i,b);});});
 close.addEventListener('click',shut);
 lb.addEventListener('click',function(ev){if(ev.target===lb||ev.target===img)shut();});
 document.addEventListener('keydown',function(ev){
  if(!lb.classList.contains('on'))return;
  if(ev.key==='Escape')shut();
  else if(ev.key==='ArrowRight'&&photos.length>1)show(idx+1);
  else if(ev.key==='ArrowLeft'&&photos.length>1)show(idx-1);
  else if(ev.key==='Tab'){ev.preventDefault();close.focus();}
 });
}

/* Upload form */
var form=document.getElementById('gc-form'); if(!form) return;
var btn=document.getElementById('gc-submit'), msg=document.getElementById('gc-msg'), cfg=null;
var photo=document.getElementById('gc-photo'), prev=document.getElementById('gc-preview'), prevImg=document.getElementById('gc-preview-img');
var dateEl=document.getElementById('gc-date');
if(dateEl){var t=new Date();dateEl.max=t.getFullYear()+'-'+String(t.getMonth()+1).padStart(2,'0')+'-'+String(t.getDate()).padStart(2,'0');}
function say(text,kind){msg.textContent=text;msg.className='gc-msg'+(kind?' gc-'+kind:'');}
function configured(c){var n=c&&String(c.cloud_name||'').trim();return !!(n&&c.provider==='cloudinary'&&/^[A-Za-z0-9_-]+$/.test(n));}
getJSON('data/catches-config.json').then(function(c){
 cfg=c;
 if(configured(c)){btn.disabled=false;btn.removeAttribute('aria-disabled');btn.textContent='Share my catch';}
}).catch(function(){});

photo.addEventListener('change',function(){
 var f=photo.files&&photo.files[0]; prev.hidden=true;
 if(!f) return;
 var url=URL.createObjectURL(f); prevImg.onload=function(){prev.hidden=false;}; prevImg.onerror=function(){prev.hidden=true;}; prevImg.src=url;
});

/* Shrink large photos in the browser (max 2000 px, JPEG) to save upload time and storage.
   If the browser can't decode the file (some HEIC photos), send the original. */
function shrink(file){
 return new Promise(function(resolve){
  if(!/^image\/(jpeg|png|webp)$/.test(file.type)||typeof createImageBitmap!=='function') return resolve(file);
  createImageBitmap(file,{imageOrientation:'from-image'}).then(function(bmp){
   var max=2000, s=Math.min(1,max/Math.max(bmp.width,bmp.height));
   if(s===1&&file.size<1.5*1024*1024) return resolve(file);
   var c=document.createElement('canvas'); c.width=Math.round(bmp.width*s); c.height=Math.round(bmp.height*s);
   c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);
   c.toBlob(function(b){resolve(b&&b.size<file.size?new File([b],'catch.jpg',{type:'image/jpeg'}):file);},'image/jpeg',0.85);
  }).catch(function(){resolve(file);});
 });
}
function ctxVal(s){return String(s||'').replace(/[\\|=]/g,' ').replace(/\s+/g,' ').trim();}

form.addEventListener('submit',function(ev){
 ev.preventDefault();
 if(!configured(cfg)){say('Uploads open soon. Please check back later.','err');return;}
 var f=photo.files&&photo.files[0];
 if(!f){say('Please choose a photo first.','err');photo.focus();return;}
 if(!/^image\//.test(f.type)&&!/\.(heic|heif|jpe?g|png|webp)$/i.test(f.name)){say('Please choose a photo file (JPG, PNG or HEIC).','err');photo.focus();return;}
 if(f.size>25*1024*1024){say('That photo is very large (over 25 MB). Please choose a smaller photo.','err');return;}
 if(!document.getElementById('gc-ok').checked){say('Please tick the box to confirm you took this photo and it is OK to share it.','err');document.getElementById('gc-ok').focus();return;}
 var name=document.getElementById('gc-name').value.trim().split(/\s+/)[0]||'';
 var ctx=[['angler',name],['species',document.getElementById('gc-species').value],['catch_date',dateEl?dateEl.value:''],['caption',document.getElementById('gc-caption').value]]
   .map(function(kv){return [kv[0],ctxVal(kv[1])];}).filter(function(kv){return kv[1];}).map(function(kv){return kv[0]+'='+kv[1];}).join('|');
 btn.disabled=true; say('Sending your photo...');
 shrink(f).then(function(file){
  var fd=new FormData();
  fd.append('file',file);
  fd.append('upload_preset',cfg.upload_preset||'palms_great_catches');
  fd.append('tags',cfg.tag||'palms-great-catches');
  if(ctx) fd.append('context',ctx);
  return fetch('https://api.cloudinary.com/v1_1/'+encodeURIComponent(cfg.cloud_name.trim())+'/image/upload',{method:'POST',body:fd});
 }).then(function(r){return r.json().then(function(j){if(!r.ok) throw new Error((j.error&&j.error.message)||('HTTP '+r.status));return j;});})
 .then(function(){
  form.reset(); prev.hidden=true;
  say('Thank you! Your photo was received. It will appear in the gallery above after the next update, usually within two days.','ok');
 })
 .catch(function(err){
  say('Sorry, your photo could not be sent ('+(err&&err.message?err.message:'connection problem')+'). Please try again later.','err');
 })
 .then(function(){btn.disabled=false;});
});
})();
