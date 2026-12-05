
(function(){
var root=document.documentElement,body=document.body;
var yrEl=$('#yr');if(yrEl)yrEl.textContent=new Date().getFullYear();
var reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
function $(s,c){return (c||document).querySelector(s)}
function $$(s,c){return [].slice.call((c||document).querySelectorAll(s))}

/* theme */
var saved=null;try{saved=localStorage.getItem('theme')}catch(e){}
root.dataset.theme=saved||(matchMedia('(prefers-color-scheme: light)').matches?'light':'dark');
var themeBtn=$('#theme');
if(themeBtn)themeBtn.addEventListener('click',function(){
 var t=root.dataset.theme==='light'?'dark':'light';root.dataset.theme=t;
 try{localStorage.setItem('theme',t)}catch(e){}
});

/* nav */
var nav=$('#nav');
if(nav){function onScroll(){nav.classList.toggle('scrolled',scrollY>20)}addEventListener('scroll',onScroll,{passive:true});onScroll();}

/* menu */
var drawer=$('#drawer'),openB=$('#openMenu');
function setMenu(o){if(!drawer||!openB)return;drawer.classList.toggle('open',o);openB.setAttribute('aria-expanded',o);body.style.overflow=o?'hidden':'';if(o&&$('#closeMenu'))$('#closeMenu').focus();
 if(o&&window.gsap&&!reduce)gsap.fromTo($$('#drawer li'),{y:60,opacity:0},{y:0,opacity:1,stagger:.07,duration:.7,delay:.25,ease:'power3.out'});}
if(drawer&&openB){
 openB.addEventListener('click',function(){setMenu(true)});
 if($('#closeMenu'))$('#closeMenu').addEventListener('click',function(){setMenu(false)});
 $$('#drawer a').forEach(function(a){a.addEventListener('click',function(){setMenu(false)})});
 addEventListener('keydown',function(e){if(e.key==='Escape')setMenu(false)});
}

/* contact form -> "seal & send" animation + Odoo (/contact/submit/ajax creates a portfolio.contact record) */
(function(){
 var f=$('#form'),snd=$('#snd'),ok=$('#sndOk'),env=$('#env'),note=$('#fNote');
 if(!f)return;
 var btn=f.querySelector('button[type=submit]'),guard=window.PortfolioContactGuard,busy=false;
 if(guard)guard.attach(f);
 function parts(){
  return [].slice.call(f.children).filter(function(c){
   return c!==snd&&c!==ok&&c!==note&&c.type!=='hidden'&&!c.classList.contains('hp');
  });
 }
 function say(t,good){
  if(!note)return;
  note.textContent=t;note.className='f-note '+(good?'ok':'bad');note.hidden=false;
 }
 function resetEnvNodes(){
  if(!window.gsap||!env)return;
  gsap.set([env,env.querySelectorAll('*'),'#sndTrail path'],{clearProps:'all'});
  var flap=env.querySelector('.env-flap');if(flap)flap.style.zIndex='';
 }
 function fillOk(first){
  $('#sndTitle').innerHTML=Array.from('Sent! Talk soon, '+first+'.').map(function(ch){return ch===' '?' ':'<span class="ch">'+esc(ch)+'</span>'}).join('');
  $('#sndText').textContent='Your message is sealed and on its way. I’ll reply within 24 hours.';
  var eta=new Date(Date.now()+864e5);
  $('#sndEta').textContent=eta.toLocaleString([],{weekday:'long',hour:'numeric',minute:'2-digit'})+' · your time';
 }
 function showOk(first){
  fillOk(first);ok.hidden=false;
  if(!window.gsap||reduce)return;
  var T=gsap.timeline();
  T.fromTo('.snd-check .ring',{strokeDasharray:1,strokeDashoffset:1},{strokeDashoffset:0,duration:.6,ease:'power2.out'})
   .fromTo('.snd-check path',{strokeDasharray:1,strokeDashoffset:1},{strokeDashoffset:0,duration:.4,ease:'power2.out'},'-=.15')
   .fromTo('.snd-check',{scale:.6},{scale:1,duration:.6,ease:'elastic.out(1,.5)'},'<')
   .fromTo('#sndTitle .ch',{yPercent:110,opacity:0,rotation:8},{yPercent:0,opacity:1,rotation:0,stagger:.025,duration:.5,ease:'back.out(2)'},'-=.3')
   .fromTo('#sndText,.snd-eta,.snd-again',{y:18,opacity:0},{y:0,opacity:1,stagger:.1,duration:.5,ease:'power3.out'},'-=.3')
   .fromTo('.snd-eta .fg',{strokeDasharray:1,strokeDashoffset:1},{strokeDashoffset:0,duration:1.4,ease:'power1.inOut'},'-=.2');
 }
 function restoreParts(afterFn){
  var p=parts();
  p.forEach(function(c){c.style.visibility=''});
  if(window.gsap&&!reduce){
   gsap.fromTo(p,{y:24,opacity:0,scale:.96,filter:'blur(6px)'},{y:0,opacity:1,scale:1,filter:'blur(0px)',stagger:.05,duration:.45,ease:'power3.out',clearProps:'all',onComplete:afterFn});
  }else if(afterFn){afterFn()}
 }
 f.addEventListener('submit',function(e){
  e.preventDefault();if(busy)return;
  busy=true;btn.disabled=true;if(note)note.hidden=true;f.classList.add('sending');
  var rawName=(f.name&&f.name.value||'').trim(),firstName=(rawName.split(/\s+/)[0]||'friend');
  if($('#envFrom'))$('#envFrom').textContent='— '+(rawName||'you');

  var canAnim=!!window.gsap&&!reduce&&snd&&ok&&env;
  var fetchDone=false,fetchResult=null,sealDone=!canAnim;
  var dx=0,dy=0,L=0,path=null;

  function abortToError(errMsg,res){
   function finishErr(){
    if(guard)guard.applyResponse(f,res);
    if(window.turnstile&&window.turnstile.reset)try{window.turnstile.reset()}catch(x){}
    f.classList.remove('sending');busy=false;btn.disabled=false;
    say(errMsg,false);
   }
   if(!canAnim){
    if(snd)snd.hidden=true;
    restoreParts(finishErr);
    return;
   }
   gsap.to(env,{scale:.8,opacity:0,duration:.22,onComplete:function(){
    snd.hidden=true;resetEnvNodes();
    restoreParts(finishErr);
   }});
  }

  function launchAndShowOk(res){
   if(window.turnstile&&window.turnstile.reset)try{window.turnstile.reset()}catch(x){}
   f.reset();
   if(guard)guard.applyResponse(f,res);
   if(!canAnim){
    parts().forEach(function(c){c.style.visibility='hidden'});
    showOk(firstName);
    return;
   }
   var T2=gsap.timeline({defaults:{ease:'power3.out'}});
   T2.to(env,{y:14,scaleY:.92,scaleX:1.04,rotation:4,duration:.22,ease:'power2.out'})
     .add(function(){gsap.fromTo('.snd-lines i',{x:0,opacity:0,width:0,left:function(i){return (20+i*12)+'%'},top:function(i){return (40+i*8)+'%'}},{x:-80,opacity:.8,width:function(i){return 60+i*20},duration:.25,stagger:.04,yoyo:true,repeat:1,ease:'power2.out'})})
     .fromTo(path,{strokeDasharray:L,strokeDashoffset:L,opacity:.55},{strokeDashoffset:0,duration:.75,ease:'power2.in',immediateRender:false},'<')
     .to(env,{keyframes:[{x:dx*.25,y:40,rotation:-6,scaleX:1,scaleY:1,duration:.22,ease:'power1.in'},{x:dx*.55,y:-dy*.35,rotation:-22,scale:.7,duration:.25,ease:'none'},{x:dx,y:-dy,rotation:-34,scale:.25,opacity:0,duration:.3,ease:'power1.out'}]},'<')
     .to(path,{opacity:0,duration:.4},'+=.05')
     .add(function(){snd.hidden=true;showOk(firstName)},'-=.2');
  }

  function checkReady(){
   if(!fetchDone||!sealDone)return;
   if(fetchResult&&fetchResult.success){launchAndShowOk(fetchResult)}
   else{abortToError((fetchResult&&fetchResult.error)||'Something went wrong. Please email me directly.',fetchResult)}
  }

  function send(token){
   var fd=new FormData(f);
   fd.set('subject','Odoo project: '+(fd.get('type')||''));
   if(token)fd.set('recaptcha_token_response',token);
   fetch(f.action,{method:'POST',body:fd,credentials:'same-origin'})
    .then(function(r){return r.json().catch(function(){return {success:false}})})
    .then(function(r){fetchDone=true;fetchResult=r;checkReady()})
    .catch(function(){fetchDone=true;fetchResult={success:false,error:'Network error. Please try again or email me directly.'};checkReady()});
  }
  function startSend(){
   var key=f.dataset.recaptcha;
   if(key&&window.grecaptcha){grecaptcha.ready(function(){grecaptcha.execute(key,{action:'portfolio_contact'}).then(send,function(){send('')})})}else send('');
  }
  if(guard)guard.prepare(f,startSend);else startSend();

  if(canAnim){
   snd.hidden=false;resetEnvNodes();
   var fr=f.getBoundingClientRect(),er=env.getBoundingClientRect(),cx=er.left+er.width/2-fr.left,cy=er.top+er.height/2-fr.top;
   dx=fr.width-cx+60;dy=cy+80;
   var tr=$('#sndTrail');path=tr.querySelector('path');
   tr.setAttribute('viewBox','0 0 '+fr.width+' '+fr.height);
   path.setAttribute('d','M'+cx+' '+cy+' C '+(cx+dx*.25)+' '+(cy+40)+', '+(cx+dx*.55)+' '+(cy-dy*.35)+', '+(cx+dx)+' '+(cy-dy));
   L=path.getTotalLength();
   var paper=env.querySelector('.env-paper'),flap=env.querySelector('.env-flap'),seal=env.querySelector('.env-seal'),ink=env.querySelector('.env-ink');
   var T=gsap.timeline({defaults:{ease:'power3.out'}});
   T.to(btn,{scale:.94,duration:.12,yoyo:true,repeat:1,ease:'power1.inOut'})
    .to(parts(),{y:-24,scale:.92,opacity:0,filter:'blur(6px)',stagger:.05,duration:.45,ease:'power2.in'},'+=.02')
    .fromTo(env,{y:60,scale:.6,opacity:0,rotation:-6},{y:0,scale:1,opacity:1,rotation:0,duration:.6,ease:'back.out(1.6)'},'-=.15')
    .fromTo(paper,{yPercent:-120,rotation:-4},{yPercent:-55,rotation:0,duration:.45},'-=.2')
    .to(paper,{yPercent:4,duration:.45,ease:'power2.inOut'},'+=.25')
    .to(flap,{rotationX:0,duration:.45,ease:'power2.inOut',onStart:function(){gsap.delayedCall(.22,function(){flap.style.zIndex=3})}},'-=.05')
    .fromTo(seal,{scale:3.2,opacity:0,rotation:-40},{scale:1,opacity:1,rotation:-8,duration:.32,ease:'power4.in'},'+=.05')
    .to(env,{y:6,duration:.07,yoyo:true,repeat:1,ease:'power1.inOut'})
    .fromTo(ink,{scale:1,opacity:.8},{scale:2.4,opacity:0,duration:.6,ease:'power2.out',immediateRender:false},'<')
    .to(seal,{scale:1.08,duration:.1,yoyo:true,repeat:1},'<')
    .add(function(){sealDone=true;checkReady()},'+=.2');
  }
 });
 if($('#sndAgain')){
  $('#sndAgain').addEventListener('click',function(){
   busy=false;btn.disabled=false;f.classList.remove('sending');
   if(note)note.hidden=true;
   resetEnvNodes();
   if(window.gsap&&!reduce){
    gsap.to(ok,{opacity:0,y:-20,duration:.3,onComplete:function(){gsap.set(ok,{clearProps:'all'});ok.hidden=true;restoreParts()}});
   }else{
    ok.hidden=true;restoreParts();
   }
  });
 }
})();

/* split statement into words */
var st=$('#stText');
if(st)(function split(node){
 $$('*',node).length;
 var out='';
 node.childNodes.forEach(function(n){
  if(n.nodeType===3){out+=n.textContent.trim().split(/\s+/).filter(Boolean).map(function(w){return '<span class="wd">'+w+'</span>'}).join(' ')+' '}
  else{out+=n.textContent.trim().split(/\s+/).map(function(w){return '<span class="wd hl">'+w+'</span>'}).join(' ')}
 });
 node.innerHTML=out;
})(st);

function counters(){
 $$('[data-count]').forEach(function(el){
  var end=+el.dataset.count,suf=el.dataset.suffix||'',o={v:0};
  if(!window.gsap||reduce){el.textContent=end+suf;return}
  gsap.to(o,{v:end,duration:1.8,ease:'power3.out',onUpdate:function(){el.textContent=Math.round(o.v)+suf}});
 });
}

/* lead typing */
function prepLead(){
 var el=$('#lead');if(!el)return function(){};
 var segs=[];
 el.childNodes.forEach(function(n){var t=Array.from(n.textContent);if(t.length)segs.push({t:t,b:n.nodeType===1})});
 var N=segs.reduce(function(a,s){return a+s.t.length},0);
 el.style.minHeight=el.offsetHeight+'px';
 function render(k){var out='',left=k;segs.forEach(function(s){if(left<=0)return;var part=s.t.slice(0,left).join('');left-=s.t.length;out+=s.b?'<strong>'+part+'</strong>':part});el.innerHTML=out+'<span class="tcaret"></span>'}
 render(0);
 return function(){
  var o={k:0};
  gsap.fromTo(el,{scale:.6,opacity:0,filter:'blur(14px)',transformOrigin:'0% 50%'},{scale:1,opacity:1,filter:'blur(0px)',duration:1.2,ease:'expo.out'});
  gsap.to(o,{k:N,duration:N*.024,ease:'none',delay:.2,onUpdate:function(){render(Math.round(o.k))},onComplete:function(){setTimeout(function(){var c=el.querySelector('.tcaret');if(c)c.remove()},2500)}});
 };
}

/* ODOO ICON SWITCH
   true  = show the official Odoo app icons
   false = show neutral letter badges instead (use this if you prefer not to show Odoo's icons) */
var USE_ODOO_ICONS=true;
if(!USE_ODOO_ICONS){root.classList.add('no-odoo-icons');$$('.oi').forEach(function(i){var n=(i.parentElement.querySelector('span,b')||{}).textContent||'';i.dataset.l=n.replace(/[^A-Za-z ]/g,'').split(/\s+/).filter(Boolean).map(function(w){return w[0]}).join('').slice(0,3).toUpperCase()})}

document.addEventListener('click',function(e){var a=e.target.closest('.js-scroll');if(!a)return;e.preventDefault();var t=$(a.getAttribute('href'));if(t)t.scrollIntoView({behavior:reduce?'auto':'smooth'})});

/* tech tower is built from the list, so adding a <li> is all it takes */
var techGap=58;
(function(){
 var tw=$('#tower'),items=$$('#layers li'),n=items.length;if(!tw||!n)return;
 techGap=Math.max(24,Math.min(58,300/n));
 tw.innerHTML=items.map(function(li,i){var c=li.dataset.c||'#8b3dff';li.querySelector('.ln').style.background=c;
  return '<div class="slab" style="--c:'+c+';--t:'+Math.round(Math.min(26,techGap*.45))+'px;transform:translateZ('+(i*techGap)+'px)"><span class="s-ic">'+li.querySelector('.ln').textContent+'</span><b>'+li.querySelector('b').textContent+'</b></div>'}).join('');
 tw.style.marginTop=Math.round(n*techGap*.42)+'px';
 tw.classList.toggle('tight',techGap<40);
})();

/* ===== ALL MODULES PAGE =====
   To add a module: copy one line in MODULES. Put a banner image path in img to show your own artwork. */
var AB={};try{AB=JSON.parse(document.getElementById('abData').textContent)}catch(err){}
var MODULES=AB.modules||[];
var APPC={'Point of Sale':'#f2994a','Sales':'#eb5757','CRM':'#20a39e','Discuss':'#f2711c','Improvements':'#5b8cff','Website':'#2d9cdb','eCommerce':'#9b51e0','Accounting':'#16a085','Inventory':'#e67e22','Purchase':'#3f8efc','Manufacturing':'#c0392b','Project':'#27ae60','Employees':'#8e44ad'};
(function(){var pal=['#ff6b9d','#00b894','#6c5ce7','#fdcb6e','#0984e3','#e17055'],k=0;MODULES.forEach(function(m){if(!m.apps||!m.apps.length)m.apps=['Odoo'];m.apps.forEach(function(a){if(!APPC[a])APPC[a]=a==='Odoo'?'#8b3dff':pal[k++%pal.length]})})})();
var homeTitle=AB.homeTitle||document.title,homeDesc=AB.homeDesc||'',modsDocTitle='All Custom Odoo Modules ('+MODULES.length+') | '+(AB.owner||'Amul Babariya');
function setMeta(t,p,d){
 if(t)document.title=t;
 try{if(p)history.replaceState(null,'',p)}catch(err){}
 var can=document.querySelector('link[rel="canonical"]');
 if(can&&p)can.setAttribute('href',location.origin+p);
 var md=document.querySelector('meta[name="description"]');
 if(md&&d)md.setAttribute('content',d);
}
var animOK=!!window.gsap&&!reduce,FlipOK=animOK&&!!window.Flip;
if(animOK&&window.ScrollTrigger){gsap.registerPlugin(ScrollTrigger);root.classList.add('mpin');ScrollTrigger.config({ignoreMobileResize:true})}
if(FlipOK)gsap.registerPlugin(Flip);
var mods=$('#mods'),mGrid=$('#mGrid'),mSearch=$('#mSearch'),sel={ver:new Set(),app:new Set()},modsOpen=false,lastFocus=null,shown=MODULES.length;
function slug(s){return String(s).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function coverHTML(m){var c=APPC[m.apps[0]]||'#8b3dff',v=m.ver?'<span class="mc-ver">Version : '+esc(m.ver)+'</span>':'';return '<div class="mc-art" style="--a:'+c+'"><b class="mc-name">'+esc(m.name)+'</b>'+v+'<div class="mc-ui" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div></div>'}
function countBy(fn){var o={};MODULES.forEach(function(m){fn(m).forEach(function(k){o[k]=(o[k]||0)+1})});return o}
function chips(el,key,counts,color){el.innerHTML=Object.keys(counts).sort().map(function(k){return '<button type="button" class="fchip" aria-pressed="false" data-k="'+key+'" data-v="'+esc(k)+'"><i style="background:'+(color?(APPC[k]||'#8b3dff'):'var(--accent)')+'"></i>'+esc(color?k:'Odoo '+k)+'<em>'+counts[k]+'</em></button>'}).join('')}
function updateFilterNav(box){
 var tr=box.querySelector('.fg-track'),prev=box.querySelector('.fg-nav.prev'),next=box.querySelector('.fg-nav.next');
 if(!tr||!prev||!next)return;
 var max=tr.scrollWidth-tr.clientWidth,sl=tr.scrollLeft,canL=max>4&&sl>4,canR=max>4&&sl<max-4;
 box.classList.toggle('can-l',canL);box.classList.toggle('can-r',canR);
 prev.hidden=!canL;next.hidden=!canR;
}
function syncFilterScroll(){if(mods)$$('[class*="fg-scroll"]',mods).forEach(updateFilterNav)}
function openMods(x,y){
 if(!mods||modsOpen)return;modsOpen=true;lastFocus=document.activeElement;
 mods.hidden=false;mods.scrollTop=0;body.style.overflow='hidden';
 setMeta(modsDocTitle,'/my-modules');
 requestAnimationFrame(syncFilterScroll);
 if(x==null){x=innerWidth/2;y=innerHeight/2}
 if($('#mCount'))setCount(shown);
 if(animOK){
  gsap.fromTo(mods,{clipPath:'circle(0px at '+x+'px '+y+'px)'},{clipPath:'circle(150% at '+x+'px '+y+'px)',duration:.9,ease:'power3.inOut',clearProps:'clipPath'});
  gsap.fromTo('#modsTitle .ch',{yPercent:120,rotation:10,opacity:0},{yPercent:0,rotation:0,opacity:1,stagger:.025,duration:.7,ease:'back.out(1.7)',delay:.35});
  gsap.fromTo('.m-actions>*,.m-sub,.m-search',{y:24,opacity:0},{y:0,opacity:1,stagger:.06,duration:.6,delay:.4,ease:'power3.out'});
  gsap.fromTo('.m-filters',{x:-50,opacity:0},{x:0,opacity:1,duration:.8,delay:.5,ease:'power3.out',clearProps:'transform'});
  gsap.fromTo($$('.m-card',mGrid).filter(function(c){return c.style.display!=='none'}),{y:80,opacity:0,scale:.88,rotationX:-18,transformPerspective:900},{y:0,opacity:1,scale:1,rotationX:0,stagger:.06,duration:.9,delay:.55,ease:'power3.out',clearProps:'transform'});
 }
 setTimeout(function(){if($('#modsBack'))$('#modsBack').focus({preventScroll:true})},50);
}
function closeMods(then){
 if(!mods||!modsOpen)return;modsOpen=false;
 function done(){mods.hidden=true;body.style.overflow='';setMeta(homeTitle,'/',homeDesc);if(lastFocus&&lastFocus.focus)lastFocus.focus({preventScroll:true});if(then)then()}
 if(animOK)gsap.to(mods,{clipPath:'circle(0px at 50% 0%)',duration:.7,ease:'power3.inOut',onComplete:function(){gsap.set(mods,{clearProps:'clipPath'});done()}});else done();
}
function setCount(n){var el=$('#mCount');if(!el)return;if(!animOK){el.textContent=n;return}var o={v:+el.textContent||0};gsap.to(o,{v:n,duration:.6,ease:'power2.out',onUpdate:function(){el.textContent=Math.round(o.v)}})}
function applyFilters(){
 if(!mGrid||!mSearch)return;
 var q=mSearch.value.trim().toLowerCase(),cards=$$('.m-card',mGrid),state=FlipOK&&modsOpen?Flip.getState(cards):null,n=0;
 cards.forEach(function(c){var ok=(!sel.ver.size||sel.ver.has(c.dataset.ver))&&(!sel.app.size||c.dataset.apps.split('|').some(function(a){return sel.app.has(a)}))&&(!q||c.dataset.q.indexOf(q)>-1);c.style.display=ok?'':'none';if(ok)n++});
 $('#mEmpty').hidden=n>0;$('#mClear').hidden=!(sel.ver.size||sel.app.size||q);
 if(n!==shown){shown=n;setCount(n)}
 if(state)Flip.from(state,{duration:.6,ease:'power3.inOut',scale:true,absolute:true,
  onEnter:function(els){return gsap.fromTo(els,{opacity:0,scale:.8,y:30},{opacity:1,scale:1,y:0,duration:.55,stagger:.04})},
  onLeave:function(els){return gsap.to(els,{opacity:0,scale:.8,duration:.4})}});
 if(!n&&animOK)gsap.fromTo('#mEmpty',{opacity:0,y:20},{opacity:1,y:0,duration:.5});
}
if(mods&&mGrid&&mSearch){
 if(!mGrid.children.length){
  mGrid.innerHTML=MODULES.map(function(m,mi){
   return '<a class="m-card" href="'+esc(m.url)+'" data-i="'+mi+'" data-ver="'+esc(m.ver)+'" data-apps="'+esc(m.apps.join('|'))+'" data-q="'+esc((m.name+' '+m.desc+' '+m.apps.join(' ')).toLowerCase())+'"><div class="m-cardin"><div class="mc-cover">'+coverHTML(m)+'</div><div class="mc-body"><b>'+esc(m.name)+'</b><p>'+esc(m.desc)+'</p><div class="mc-tags">'+(m.ver?'<span>⑂ Odoo '+esc(m.ver)+'</span>':'')+m.apps.map(function(a){return '<span><i style="background:'+(APPC[a]||'#8b3dff')+'"></i>'+esc(a)+'</span>'}).join('')+'</div></div></div></a>';
  }).join('');
 }
 chips($('#fVer'),'ver',countBy(function(m){return m.ver?[m.ver]:[]}),false);
 chips($('#fApp'),'app',countBy(function(m){return m.apps}),true);
 $$('.fg-track',mods).forEach(function(tr){tr.addEventListener('scroll',function(){updateFilterNav(tr.parentNode)},{passive:true})});
 addEventListener('resize',syncFilterScroll);
 if(document.fonts&&document.fonts.ready)document.fonts.ready.then(syncFilterScroll);
 (function(t){if(t)t.innerHTML=Array.from(t.textContent).map(function(ch){return ch===' '?' ':'<span class="ch">'+ch+'</span>'}).join('')})($('#modsTitle'));
 $('.m-filters').addEventListener('click',function(e){
  var nav=e.target.closest('.fg-nav');
  if(nav){var tr=nav.parentNode.querySelector('.fg-track');if(tr)tr.scrollBy({left:(nav.classList.contains('next')?1:-1)*Math.max(140,Math.round(tr.clientWidth*.65)),behavior:reduce?'auto':'smooth'});return}
  var b=e.target.closest('.fchip');
  if(b){var on=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',on);sel[b.dataset.k][on?'add':'delete'](b.dataset.v);
   if(animOK)gsap.fromTo(b,{scale:.94},{scale:1,duration:.4,ease:'back.out(3)'});applyFilters();return}
  if(e.target.closest('#mClear')){sel.ver.clear();sel.app.clear();mSearch.value='';$$('.fchip').forEach(function(c){c.setAttribute('aria-pressed','false')});applyFilters()}
 });
 mSearch.addEventListener('input',applyFilters);
 mGrid.addEventListener('click',function(e){var c=e.target.closest('.m-card');if(!c)return;e.preventDefault();openDetail(+c.dataset.i,e.clientX,e.clientY)});
 $('#modsBack').addEventListener('click',function(e){if($('.hero')){e.preventDefault();closeMods()}});
 function goContact(e){if(!$('#contact'))return;e.preventDefault();closeMods(function(){$('#contact').scrollIntoView({behavior:reduce?'auto':'smooth'})})}
 $('#modsTalk').addEventListener('click',goContact);$('#mEmptyTalk').addEventListener('click',goContact);
 setCount(shown);
 if(AB.route==='modules'){
  modsOpen=true;mods.hidden=false;body.style.overflow='hidden';syncFilterScroll();
  var sp=new URLSearchParams(location.search).get('search');
  if(sp){mSearch.value=sp;applyFilters()}
  if(animOK){
   root.classList.remove('js');
   gsap.fromTo('#modsTitle .ch',{yPercent:120,rotation:10,opacity:0},{yPercent:0,rotation:0,opacity:1,stagger:.02,duration:.6,ease:'back.out(1.7)'});
   gsap.fromTo('.m-actions>*,.m-sub,.m-search',{y:20,opacity:0},{y:0,opacity:1,stagger:.05,duration:.5,delay:.1,ease:'power3.out'});
   gsap.fromTo('.m-filters',{x:-30,opacity:0},{x:0,opacity:1,duration:.6,delay:.15,ease:'power3.out',clearProps:'transform'});
   gsap.fromTo($$('.m-card',mGrid),{y:40,opacity:0,scale:.95},{y:0,opacity:1,scale:1,stagger:.04,duration:.6,delay:.2,ease:'power3.out',clearProps:'transform'});
  }
 }else if(location.hash==='#modules'){
  setTimeout(function(){openMods()},300);
 }
}
document.addEventListener('click',function(e){var a=e.target.closest('.js-modules');if(!a||!mods)return;e.preventDefault();setMenu(false);openMods(e.clientX||null,e.clientY||null)});
addEventListener('keydown',function(e){if(e.key!=='Escape')return;if(lb&&!lb.hidden)closeLB();else if(detOpen&&(modsOpen||$('.hero')))closeDetail();else if(modsOpen&&$('.hero'))closeMods()});

/* ===== MODULE DETAIL PAGE =====
   Content comes from MODULES[i].detail: tagline, tech, intro, features, hlTitle, highlights, shots[{src,cap}].
   Anything missing is simply skipped. */
var detail=$('#detail'),dIn=$('#dIn'),detOpen=false,curMod=0,dctx=null,lastFocusD=null,lb=$('#lb'),lbImg=$('#lbImg');
function dcxHTML(m,c,tech,i){
 var app=m.apps[0]||'',pos=/point of sale|restaurant|pos/i.test(app),grid=pos||/website|ecommerce/i.test(app);
 var meta=(m.ver?'Odoo '+esc(m.ver)+(app?' · ':''):'')+(app?esc(app):'Custom Module');
 var ui='<div class="dv-ui"><div class="dv-nav"><b></b><span></span><span></span><em></em></div>'+
  (grid?'<div class="dv-body">'+'<b></b>'.repeat(8)+'</div>':'<div class="dv-list">'+'<div><i></i><span></span><u></u></div>'.repeat(6)+'</div>')+
  '<div class="dv-pop"><b></b><div><i></i><i></i><i></i></div></div></div>';
 return '<div class="dv" style="--a:'+c+'">'+
  '<div class="dv-copy"><span class="dv-k"><i></i>'+meta+'</span><b class="dv-name">'+esc(m.name)+'</b><p class="dv-tag">'+esc(m.desc)+'</p></div>'+
  '<div class="dv-stage" aria-hidden="true"><div class="dv-shadow"></div><div class="dv-dev '+(pos?'dv-pos':'dv-lap')+'">'+
   '<div class="dv-scr">'+ui+'</div>'+(pos?'<div class="dv-neck"></div><div class="dv-base"></div>':'<div class="dv-deck"></div>')+
  '</div></div></div>'}
function letters(s){return s.split(' ').map(function(w){return '<span class="w">'+Array.from(w).map(function(ch){return '<span class="ch">'+esc(ch)+'</span>'}).join('')+'</span>'}).join(' ')}
function renderDetail(i){
 var m=MODULES[i],d=m.detail||{},c=APPC[m.apps[0]]||'#8b3dff',tech=d.tech||[],intro=d.intro||[m.desc],feats=d.features||[],hl=d.highlights||[],shots=d.shots||[],nx=MODULES[(i+1)%MODULES.length];
 var verLabel=m.ver?'Odoo '+m.ver:'Odoo Custom',tag=detail.getAttribute('role')==='main'?'h1':'h2';
 var s='<div class="d-glow" style="--a:'+c+'"></div>'+
 '<header class="d-hero"><div class="d-bgword" aria-hidden="true">'+esc(m.apps[0])+'</div>'+
 '<div class="d-actions"><a class="pill" href="/my-modules" data-d="back">← Back</a><a class="pill solid" href="/#contact" data-d="talk">✉ Get in touch</a></div>'+
 '<nav class="d-crumb" aria-label="Breadcrumb"><a href="/my-modules" data-d="back">All modules</a><span>/</span><span>'+esc(m.apps.join(', '))+'</span><span>/</span><b aria-current="page">'+esc(m.name)+'</b></nav>'+
 '<'+tag+' class="d-title" id="dTitle" aria-label="'+esc(m.name)+'">'+letters(m.name)+'</'+tag+'>'+
 '<p class="d-tagline">'+esc(d.tagline||m.desc)+'</p>'+
 '<div class="d-tags"><span>⑂ '+esc(verLabel)+'</span>'+m.apps.map(function(a){return '<span><i style="background:'+(APPC[a]||c)+'"></i>'+esc(a)+'</span>'}).join('')+tech.map(function(t){return '<span class="t">'+esc(t)+'</span>'}).join('')+'</div></header>'+
 '<div class="d-cover"><div class="d-cover-box"><div class="d-cover-in">'+dcxHTML(m,c,tech,i)+'</div></div>'+
 '<div class="d-facts"><div><small>Version</small><b>'+esc(verLabel)+'</b></div><div><small>Works with</small><b>'+esc(m.apps.join(', '))+'</b></div><div><small>Built with</small><b>'+esc(tech.length?tech.join(', '):'Python, XML')+'</b></div>'+
 (m.appsUrl?'<a class="btn p" href="'+esc(m.appsUrl)+'" target="_blank" rel="noopener noreferrer">View on Odoo Apps ↗</a>':'<a class="btn p" href="/#contact" data-d="talk">Get this module ✉</a>')+'</div></div>'+
 '<section class="d-sec"><h2 class="eyebrow">Overview</h2>'+(d.html?'<div class="d-intro d-rich">'+d.html+'</div>':'<div class="d-intro">'+intro.map(function(p){return '<p>'+esc(p)+'</p>'}).join('')+'</div>')+'</section>';
 if(feats.length)s+='<section class="d-sec" style="--a:'+c+'"><h2 class="eyebrow">How it works</h2><div class="d-feats">'+feats.map(function(f,k){return '<div class="d-feat"><span>0'+(k+1)+'</span><b>'+esc(f.t)+'</b><p>'+esc(f.d)+'</p></div>'}).join('')+'</div></section>';
 if(hl.length)s+='<section class="d-sec"><h2 class="eyebrow">'+esc(d.hlTitle||'Highlights')+'</h2><div class="d-hls">'+hl.map(function(x){return '<div class="d-hl"><i></i><b>'+esc(x.t)+'</b><p>'+esc(x.d)+'</p></div>'}).join('')+'</div></section>';
 if(shots.length)s+='<section class="d-sec"><h2 class="eyebrow">See it in action</h2><h3 class="d-h3">Step by step</h3><div class="d-shots"><div class="d-rail" aria-hidden="true"><i></i></div>'+shots.map(function(x,k){return '<figure class="d-shot"><span class="d-num">'+(k+1)+'</span><figcaption>'+esc(x.cap||'')+'</figcaption><button type="button" class="d-frame"'+(x.src?' data-src="'+esc(x.src)+'"':'')+' aria-label="Screenshot '+(k+1)+'"><span class="d-bar"><i></i><i></i><i></i></span>'+(x.src?'<img src="'+esc(x.src)+'" alt="'+esc(x.cap||m.name)+'" loading="lazy">':'<span class="d-ph" style="--a:'+c+'">Screenshot '+(k+1)+'</span>')+'</button></figure>'}).join('')+'</div></section>';
 s+=$('#dialTpl').innerHTML;
 s+='<section class="d-sec"><h2 class="eyebrow">Next module</h2><a class="d-next" href="'+esc(nx.url)+'" data-d="next"><div class="d-next-cover">'+coverHTML(nx)+'</div><div><small>Up next</small><b>'+esc(nx.name)+'</b><p>'+esc(nx.desc)+'</p></div><span class="d-next-arrow">→</span></a></section>'+
 '<div class="d-bottom"><a class="pill" href="/my-modules" data-d="back">← All modules</a><a class="pill solid" href="/#contact" data-d="talk">✉ Get in touch</a><button type="button" class="icon-btn" data-d="top" aria-label="Back to top">↑</button></div>';
 return s;
}
var detRefRaf=0,detRO=null;
function clearDetObservers(){
 if(detRefRaf){cancelAnimationFrame(detRefRaf);detRefRaf=0}
 if(detRO){detRO.disconnect();detRO=null}
}
function refreshDetailST(){
 if(!detOpen||!animOK||!window.ScrollTrigger)return;
 if(detRefRaf)cancelAnimationFrame(detRefRaf);
 detRefRaf=requestAnimationFrame(function(){
  detRefRaf=0;
  if(!detOpen||!window.ScrollTrigger)return;
  var y=detail.scrollTop;
  ScrollTrigger.refresh();
  if(!y&&detail.scrollTop)detail.scrollTop=0;
 });
}
function watchDetailLayout(){
 clearDetObservers();
 $$('img',dIn).forEach(function(im){
  if(im.loading==='lazy')im.loading='eager';
  if(!im.complete){
   im.addEventListener('load',refreshDetailST,{once:true});
   im.addEventListener('error',refreshDetailST,{once:true});
  }
 });
 if(window.ResizeObserver){
  var track=$$('.d-hero,.d-cover,.d-sec:not(.dial)',dIn);
  var measureH=function(){return track.reduce(function(a,el){return a+el.offsetHeight},0)};
  var lastH=measureH();
  detRO=new ResizeObserver(function(){
   var h=measureH();
   if(Math.abs(h-lastH)>2){lastH=h;refreshDetailST()}
  });
  track.forEach(function(el){detRO.observe(el)});
 }
 if(document.fonts&&document.fonts.ready)document.fonts.ready.then(refreshDetailST);
}
function animDetail(){
 if(dctx){dctx.revert();dctx=null}
 if(ddm){ddm.revert();ddm=null}
 if(!animOK)return;
 dctx=gsap.context(function(){
  var S=function(t,o){o=o||{};o.scroller=detail;o.trigger=t;return o};
  gsap.from('.d-bgword',{xPercent:25,opacity:0,duration:1.4,ease:'power3.out',delay:.2});
  gsap.from('.d-title .ch',{yPercent:120,rotation:10,opacity:0,stagger:.018,duration:.8,ease:'back.out(1.6)',delay:.3});
  gsap.from('.d-actions>*,.d-crumb,.d-tagline,.d-tags>*',{y:24,opacity:0,stagger:.05,duration:.6,delay:.35,ease:'power3.out'});
  gsap.from('.d-cover-box',{y:140,scale:.86,rotationX:14,transformPerspective:1400,opacity:0,duration:1.3,ease:'power3.out',delay:.5});
  gsap.fromTo('.d-cover-in',{yPercent:-6},{yPercent:6,ease:'none',scrollTrigger:S('.d-cover-box',{start:'top bottom',end:'bottom top',scrub:true})});
  if($('.dv',detail)){
   gsap.from('.dv-copy>*',{y:24,opacity:0,stagger:.1,duration:.7,delay:.8,ease:'power3.out'});
   gsap.from('.dv-dev',{y:60,rotationY:-40,opacity:0,duration:1.3,delay:.7,ease:'power3.out'});
   gsap.from('.dv-shadow',{scaleX:.4,opacity:0,duration:1.3,delay:.7,ease:'power3.out'});
   gsap.fromTo('.dv-ui',{filter:'brightness(0)'},{filter:'brightness(1)',duration:.6,delay:1.4,ease:'power2.out',clearProps:'filter'});
   gsap.from('.dv-body b,.dv-list>div',{y:10,opacity:0,stagger:.05,duration:.4,delay:1.6,ease:'power2.out'});
   gsap.from('.dv-pop',{y:20,scale:.85,opacity:0,duration:.5,delay:2.1,ease:'back.out(1.8)'});
  }
  gsap.from('.d-facts>*',{y:40,opacity:0,stagger:.08,duration:.6,delay:.9,ease:'power3.out'});
  gsap.utils.toArray('.d-sec>.eyebrow,.d-h3').forEach(function(e){gsap.from(e,{y:30,opacity:0,duration:.7,ease:'power3.out',scrollTrigger:S(e,{start:'top 88%'})})});
  gsap.utils.toArray('.d-intro>p,.d-intro>div,.d-intro>h2,.d-intro>h3,.d-intro>h4,.d-intro>ul,.d-intro>ol').forEach(function(p){gsap.fromTo(p,{opacity:.12,y:30},{opacity:1,y:0,ease:'none',scrollTrigger:S(p,{start:'top 90%',end:'top 55%',scrub:1})})});
  if($('.d-feats',detail))gsap.from('.d-feat',{y:70,rotationX:-25,transformPerspective:900,opacity:0,stagger:.14,duration:.9,ease:'power3.out',scrollTrigger:S('.d-feats',{start:'top 85%'})});
  gsap.utils.toArray('.d-hl').forEach(function(x){gsap.timeline({scrollTrigger:S(x,{start:'top 88%'})}).from(x,{x:-70,opacity:0,duration:.7,ease:'power3.out'}).from(x.querySelector('i'),{scaleY:0,duration:.5},'-=.3')});
  if($('.d-shots',detail)){
   gsap.fromTo('.d-rail i',{scaleY:0},{scaleY:1,ease:'none',scrollTrigger:S('.d-shots',{start:'top 60%',end:'bottom 60%',scrub:true})});
   gsap.utils.toArray('.d-shot').forEach(function(x){
    gsap.fromTo(x.querySelector('.d-frame'),{scale:.84,rotationX:16,y:90,opacity:0,transformPerspective:1400},{scale:1,rotationX:0,y:0,opacity:1,ease:'power2.out',scrollTrigger:S(x,{start:'top 95%',end:'top 45%',scrub:1})});
    gsap.timeline({scrollTrigger:S(x,{start:'top 78%'})}).from(x.querySelector('.d-num'),{scale:0,rotation:-180,duration:.6,ease:'back.out(2)'}).from(x.querySelector('figcaption'),{x:-30,opacity:0,duration:.5},'-=.3');
   });
  }
  gsap.from('.d-next',{y:60,scale:.92,opacity:0,duration:.8,ease:'power3.out',scrollTrigger:S('.d-next',{start:'top 92%'})});
 },detail);
 initDial();
 watchDetailLayout();
}
function openDetail(i,x,y){
 var first=!detOpen;curMod=i;detOpen=true;
 function swap(){clearDetObservers();gsap.set(dIn,{clearProps:'all'});dIn.innerHTML=renderDetail(i);detail.scrollTop=0;animDetail();if(animOK&&window.ScrollTrigger)ScrollTrigger.refresh()}
 if(first){
  lastFocusD=document.activeElement;detail.hidden=false;body.style.overflow='hidden';swap();
  if(animOK){if(x==null){x=innerWidth/2;y=innerHeight/2}gsap.fromTo(detail,{clipPath:'circle(0px at '+x+'px '+y+'px)'},{clipPath:'circle(150% at '+x+'px '+y+'px)',duration:.9,ease:'power3.inOut',clearProps:'clipPath',onComplete:refreshDetailST})}
  setTimeout(function(){var b=$('[data-d="back"]',detail);if(b)b.focus({preventScroll:true})},60);
 }else if(animOK){gsap.to(dIn,{opacity:0,y:-50,duration:.35,ease:'power2.in',onComplete:function(){swap();gsap.fromTo(dIn,{opacity:0,y:50},{opacity:1,y:0,duration:.55,ease:'power3.out',clearProps:'all',onComplete:refreshDetailST})}})}
 else swap();
 try{
  var mObj=MODULES[i],dTitle=mObj.name+' – '+(mObj.ver?'Odoo '+mObj.ver+' Module':'Odoo Module')+' | '+(AB.owner||'Amul Babariya');
  setMeta(dTitle,mObj.url,mObj.desc);
 }catch(err){}
}
function closeDetail(then){
 if(!detOpen)return;detOpen=false;
 function done(){clearDetObservers();detail.hidden=true;if(ddm){ddm.revert();ddm=null}if(dctx){dctx.revert();dctx=null}dIn.innerHTML='';if(!modsOpen)body.style.overflow='';
  setMeta(modsOpen?modsDocTitle:homeTitle,modsOpen?'/my-modules':'/',modsOpen?'':homeDesc);
  if(lastFocusD&&lastFocusD.focus)lastFocusD.focus({preventScroll:true});if(then)then()}
 if(animOK)gsap.to(detail,{clipPath:'circle(0px at 50% 0%)',duration:.7,ease:'power3.inOut',onComplete:function(){gsap.set(detail,{clearProps:'clipPath'});done()}});else done();
}
function openLB(src,alt){lbImg.src=src;lbImg.alt=alt||'Odoo module screenshot preview';lb.hidden=false;if(animOK){gsap.fromTo(lb,{opacity:0},{opacity:1,duration:.3});gsap.fromTo(lbImg,{scale:.8,opacity:0},{scale:1,opacity:1,duration:.5,ease:'power3.out'})}}
function closeLB(){if(animOK)gsap.to(lb,{opacity:0,duration:.25,onComplete:function(){lb.hidden=true;lbImg.removeAttribute('src');lbImg.alt=''}});else{lb.hidden=true}}
lb.addEventListener('click',closeLB);
detail.addEventListener('click',function(e){
 var f=e.target.closest('.d-frame');if(f&&f.dataset.src){var fi=f.querySelector('img');openLB(f.dataset.src,fi&&fi.alt);return}
 var im=e.target.closest('.d-rich img');if(im){openLB(im.currentSrc||im.src,im.alt);return}
 var a=e.target.closest('[data-d]');if(!a)return;
 var k=a.dataset.d;
 if(k==='back'){if(modsOpen||$('.hero')){e.preventDefault();closeDetail()}}
 else if(k==='next'){e.preventDefault();openDetail((curMod+1)%MODULES.length)}
 else if(k==='top'){e.preventDefault();if(animOK)gsap.to(detail,{scrollTop:0,duration:.8,ease:'power3.inOut'});else detail.scrollTop=0}
 else if(k==='talk'){if($('#contact')){e.preventDefault();closeDetail(function(){if(modsOpen)closeMods(function(){$('#contact').scrollIntoView({behavior:reduce?'auto':'smooth'})});else $('#contact').scrollIntoView({behavior:reduce?'auto':'smooth'})})}}
});
document.addEventListener('click',function(e){var a=e.target.closest('.js-detail');if(!a)return;e.preventDefault();var h=a.getAttribute('href'),i=MODULES.findIndex(function(m){return m.url===h});if(i>-1)openDetail(i,e.clientX,e.clientY)});
(function(){var i=-1;if(AB.route==='detail')i=MODULES.findIndex(function(m){return m.id===AB.routeId});else{var mt=location.hash.match(/^#module\/(.+)$/);if(mt)i=MODULES.findIndex(function(m){return slug(m.name)===mt[1]})}if(i>-1){if(AB.route==='detail'&&dIn.children.length){curMod=i;detOpen=true;detail.hidden=false;body.style.overflow='hidden';root.classList.remove('js');if(animOK){var dt=$('#dTitle',dIn);if(dt){dt.setAttribute('aria-label',dt.textContent);dt.innerHTML=letters(dt.textContent)}animDetail()}}else if(!animOK){openDetail(i)}else setTimeout(function(){openDetail(i)},300)}})();

/* ===== before & after dial (lives at the end of every module detail page) ===== */
var ddm=null;
function scramble(el,text,dur){
 var chars='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789',t0=performance.now(),L=text.length;
 if(el._raf)cancelAnimationFrame(el._raf);
 (function fr(now){var p=Math.min(1,(now-t0)/dur),k=Math.floor(p*L),s=text.slice(0,k);
  for(var i=k;i<Math.min(L,k+14);i++)s+=text[i]===' '?' ':chars[Math.floor(Math.random()*chars.length)];
  el.textContent=s;if(p<1)el._raf=requestAnimationFrame(fr);else el.textContent=text})(t0);
}
function initDial(){
 if(ddm){ddm.revert();ddm=null}
 if(!animOK||!$('.dial',detail))return;
 ddm=gsap.matchMedia();
 ddm.add('all',function(){
  root.classList.add('dial-pinned');
  var sec=$('.dial',detail),items=$$('.dz-item',sec),n=items.length,icons=$$('.dz-ico',sec),ring=$('#dzRing'),cur=-1,step=360/n;
  var D=items.map(function(it){return {name:it.querySelector('.dz-it-top b').textContent,b:it.querySelector('.dz-b span').textContent,a:it.querySelector('.dz-a span').textContent,how:$$('ul li',it).map(function(l){return l.textContent})}});
  function show(i){
   if(i===cur)return;var first=cur<0;cur=i;var d=D[i];
   icons.forEach(function(c,k){c.classList.toggle('on',k===i)});
   $('#dzI').textContent=(i<9?'0':'')+(i+1);
   gsap.fromTo('#dzName',{yPercent:60,opacity:0},{yPercent:0,opacity:1,duration:.4,ease:'power3.out',onStart:function(){$('#dzName').textContent=d.name}});
   $('#dzBefore').textContent=d.b;
   gsap.fromTo('#dzBefore',{opacity:0,x:-14},{opacity:1,x:0,duration:.3});
   gsap.fromTo('#dzBefore',{backgroundSize:'0% 2.5px'},{backgroundSize:'100% 2.5px',duration:.55,delay:.25,ease:'power2.inOut'});
   scramble($('#dzAfter'),d.a,first?900:650);
   $('#dzHow').innerHTML=d.how.map(function(x){return '<li>'+esc(x)+'</li>'}).join('');
   gsap.from('#dzHow li',{x:24,opacity:0,stagger:.08,duration:.4,delay:.35,ease:'power2.out'});
  }
  var dt=gsap.timeline({scrollTrigger:{trigger:sec,scroller:detail,start:'top top',end:'+='+(n*30)+'%',pin:true,invalidateOnRefresh:true,scrub:.6,anticipatePin:1,
   snap:{snapTo:1/(n-1),inertia:false,duration:{min:.15,max:.45},delay:.08,ease:'power1.inOut'},
   onUpdate:function(s){var f=s.progress*(n-1);show(Math.round(f));icons.forEach(function(c,k){c.style.setProperty('--o',Math.max(.22,1-Math.abs(k-f)*.16))})}}});
  dt.fromTo(ring,{'--r':'0deg'},{'--r':(-(n-1)*step)+'deg',ease:'none',duration:1});
  var st=dt.scrollTrigger;show(0);
  gsap.from($('.dz-ring-w',sec),{scale:.6,rotation:-60,opacity:0,duration:1.2,ease:'power3.out',scrollTrigger:{trigger:sec,scroller:detail,start:'top 75%'}});
  gsap.from($$('.dz-head>*,.dz-panel',sec),{y:40,opacity:0,stagger:.1,duration:.8,ease:'power3.out',scrollTrigger:{trigger:sec,scroller:detail,start:'top 70%'}});
  function onIco(e){var b=e.target.closest('.dz-ico');if(!b)return;detail.scrollTo({top:st.start+(st.end-st.start)*(+b.dataset.i)/(n-1),behavior:'smooth'})}
  ring.addEventListener('click',onIco);
  return function(){root.classList.remove('dial-pinned');ring.removeEventListener('click',onIco);cur=-1};
 });
 ddm.add('not all',function(){
  $$('.dz-item',detail).forEach(function(it){
   gsap.timeline({scrollTrigger:{trigger:it,scroller:detail,start:'top 85%'}})
    .from(it,{y:50,opacity:0,duration:.6,ease:'power3.out'})
    .fromTo(it.querySelector('.dz-b span'),{backgroundSize:'0% 2.5px'},{backgroundSize:'100% 2.5px',duration:.6,ease:'power2.inOut'},'-=.1')
    .from(it.querySelector('.dz-a'),{y:20,opacity:0,duration:.45},'-=.15')
    .from(it.querySelectorAll('ul li'),{x:20,opacity:0,stagger:.07,duration:.35},'-=.2');
  });
 });
}

if(!window.gsap||reduce){root.classList.remove('js');counters();return;}
if(!$('.hero')){root.classList.remove('js');if(window.ScrollTrigger&&detOpen){ScrollTrigger.sort();ScrollTrigger.refresh()}addEventListener('load',function(){if(window.ScrollTrigger&&detOpen){ScrollTrigger.sort();ScrollTrigger.refresh()}});return;}
var startLead=prepLead();
gsap.registerPlugin(ScrollTrigger);
root.classList.add('mpin');ScrollTrigger.config({ignoreMobileResize:true});

/* ===== INTRO ===== */
gsap.set('.intro',{visibility:'visible'});root.classList.remove('js');
var intro=gsap.timeline({defaults:{ease:'power4.out'}});
intro
 .from('#nav',{y:-40,opacity:0,duration:.8})
 .from('h1 .w>span',{yPercent:115,rotate:4,duration:1.1,stagger:.07},'-=.4')
 .add(startLead,'-=.6')
 .from('.side .glow',{scale:0,opacity:0,duration:1.6,ease:'expo.out'},'-=1.4')
 .from('#bento .tile',{y:80,opacity:0,scale:.85,rotationX:-35,transformOrigin:'50% 100%',duration:1,stagger:.12,ease:'back.out(1.4)'},'-=1.3')
 .from('.spark i',{scaleY:0,duration:.8,stagger:.06,ease:'power3.out'},'-=.6')
 .from('.faces>*',{scale:0,x:-12,duration:.5,stagger:.07,ease:'back.out(2.5)'},'-=.7')
 .add(counters,'-=1.2')
 .fromTo('.me .hand',{rotate:0},{rotate:18,duration:.18,repeat:5,yoyo:true,ease:'sine.inOut'},'-=.4');

/* wave + module highlight loop */
gsap.timeline({repeat:-1,repeatDelay:4,delay:5}).to('.me .hand',{rotate:18,duration:.18,repeat:5,yoyo:true,ease:'sine.inOut'});

/* 3D tilt + spotlight on bento */
if(matchMedia('(pointer:fine)').matches){
 var bento=$('#bento'),rx=gsap.quickTo(bento,'rotationX',{duration:.8,ease:'power3'}),ry=gsap.quickTo(bento,'rotationY',{duration:.8,ease:'power3'});
 $('.hero').addEventListener('mousemove',function(e){
  var r=bento.getBoundingClientRect(),nx=(e.clientX-r.left)/r.width-.5,ny=(e.clientY-r.top)/r.height-.5;
  rx(-ny*8);ry(nx*10);
 });
 $('.hero').addEventListener('mouseleave',function(){rx(0);ry(0)});
 $$('.tile').forEach(function(t){t.addEventListener('mousemove',function(e){var r=t.getBoundingClientRect();t.style.setProperty('--mx',(e.clientX-r.left)+'px');t.style.setProperty('--my',(e.clientY-r.top)+'px')})});
 $$('.btn').forEach(function(b){
  var bx=gsap.quickTo(b,'x',{duration:.4}),by=gsap.quickTo(b,'y',{duration:.4});
  b.addEventListener('mousemove',function(e){var r=b.getBoundingClientRect();bx((e.clientX-r.left-r.width/2)*.2);by((e.clientY-r.top-r.height/2)*.3)});
  b.addEventListener('mouseleave',function(){bx(0);by(0)});
 });
}

/* ===== HERO zoom-out on scroll ===== */
var mm=gsap.matchMedia();
mm.add('(min-width: 861px)',function(){
 var heroTl=gsap.timeline({scrollTrigger:{trigger:'.hero',start:'top top',end:'bottom top',scrub:1}});
 heroTl.to('#heroCopy',{scale:.82,yPercent:-12,opacity:0,ease:'none'},0)
  .to('#heroSide',{scale:1.25,yPercent:-6,opacity:0,ease:'none'},0)
  .to('#heroBg',{scale:1.4,opacity:.3,ease:'none'},0);
});
mm.add('(max-width: 860px)',function(){
 gsap.to('#heroCopy',{scale:.92,yPercent:-8,opacity:0,ease:'none',scrollTrigger:{trigger:'#heroCopy',start:'center top',end:'bottom top',scrub:1}});
 gsap.to('#heroBg',{scale:1.25,opacity:.35,ease:'none',scrollTrigger:{trigger:'.hero',start:'top top',end:'bottom top',scrub:1}});
});

/* ===== STATEMENT zoom-in ===== */
mm.add('all',function(){
 var words=$$('#stText .wd'),pctEl=$('#pct'),pctObj={v:20};
 var stTl=gsap.timeline({scrollTrigger:{trigger:'.statement',start:'top top',end:'+=160%',pin:true,scrub:1,refreshPriority:50}});
 stTl.fromTo('#stText',{scale:3.2},{scale:1,ease:'power2.out',duration:1},0)
  .fromTo(words,{opacity:.12},{opacity:1,stagger:.08,duration:.4},.2)
  .from('#stSub .sw',{opacity:0,yPercent:120,rotationX:-85,filter:'blur(8px)',stagger:.03,duration:.3,ease:'back.out(1.6)'},.85)
  .from('#stSub .pct',{scale:.3,rotation:-12,duration:.3,ease:'back.out(3)'},1.15)
  .fromTo(pctObj,{v:0},{v:20,duration:.3,ease:'power2.out',onUpdate:function(){pctEl.textContent=Math.round(pctObj.v)}},1.15)
  .from('#stSub .ul',{scaleX:0,duration:.25,ease:'power2.inOut'},1.5)
  .to('#stText',{scale:.9,opacity:.6,duration:.4},1.4);

 /* works – 3D zoom-through */
 var cards=gsap.utils.toArray('.wcard'),n=cards.length,cur=$('#cur'),idx=$$('#wIndex li');
 gsap.set(cards,{xPercent:-50,yPercent:-50,z:-1500,opacity:0,rotationX:16});
 cards.forEach(function(c,k){c.style.pointerEvents=k===0?'auto':'none'});
 var wt=gsap.timeline({defaults:{ease:'none'},scrollTrigger:{trigger:'.works',start:'top top',end:'+='+(n*110)+'%',pin:true,scrub:1,anticipatePin:1,refreshPriority:30,
  onUpdate:function(s){var t=Math.min(n-.001,s.progress*(n+.3)),i=Math.floor(t);cur.textContent=String(i+1).padStart(2,'0');
   cards.forEach(function(c,k){c.style.pointerEvents=k===i?'auto':'none'});
   idx.forEach(function(li,k){li.classList.toggle('on',k===i);li.querySelector('i').style.transform='scaleX('+(k<i?1:k===i?t-i:0)+')'})}}});
 cards.forEach(function(c,i){
  wt.to(c,{z:0,opacity:1,rotationX:0,duration:1,ease:'power2.out'},i)
    .from(c.querySelectorAll('.wa'),{y:50,opacity:0,stagger:.07,duration:.45,ease:'power2.out'},i+.35)
    ;
  var wv=c.querySelectorAll('.wv');
  if(wv.length)wt.fromTo(wv,{rotation:6,y:80,scale:.8},{rotation:0,y:0,scale:1,duration:.7,ease:'power2.out'},i+.25);
  var mk=c.querySelector('.mock');
  if(mk){
   var tiles=mk.querySelectorAll('.mk-grid b'),hit=mk.querySelector('.mk-grid .hit'),cu=mk.querySelector('.mk-cursor');
   if(tiles.length)wt.fromTo(tiles,{scale:.5,opacity:0},{scale:1,opacity:1,stagger:.03,duration:.25,ease:'back.out(2)'},i+.3);
   wt.fromTo(mk.querySelectorAll('.mk-chip'),{scale:0,opacity:0},{scale:1,opacity:1,stagger:.08,duration:.25,ease:'back.out(2.5)'},i+.38);
   if(cu)wt.fromTo(cu,{x:70,y:60,opacity:0},{x:0,y:0,opacity:1,duration:.3,ease:'power2.out'},i+.42);
   if(hit)wt.fromTo(hit,{scale:1},{scale:.88,duration:.06,yoyo:true,repeat:1,immediateRender:false},i+.6);
   wt.fromTo(mk.querySelector('.mk-pop'),{y:40,scale:.8,opacity:0},{y:0,scale:1,opacity:1,duration:.25,ease:'back.out(1.8)'},i+.62)
     .fromTo(mk.querySelector('.mk-prog i'),{scaleX:0},{scaleX:1,duration:.25,ease:'power1.inOut'},i+.72);
  }
  if(i<n-1)wt.to(c,{z:950,rotationX:-10,duration:.85,ease:'power2.in'},i+1).to(c,{opacity:0,duration:.4,ease:'power1.in'},i+1.1);
 });
 wt.to({}, {duration:.3});
 wt.fromTo('.w-bgtext span',{xPercent:0},{xPercent:-50,duration:wt.duration()},0);
 /* process – pinned story, unique animation per step */
 var pn=$$('#pNav span'),pPct=$('#pPct'),po2={v:0},cdEl=$('#cd'),cdObj={v:3};
 gsap.set(['.s2','.s3','.s4'],{autoAlpha:0});
 var pt=gsap.timeline({defaults:{ease:'power2.out'},scrollTrigger:{trigger:'.process',start:'top top',end:'+=420%',pin:true,scrub:1,anticipatePin:1,refreshPriority:20,
  onUpdate:function(s){var i=Math.min(3,Math.floor(s.progress*4));pn.forEach(function(e,k){e.classList.toggle('on',k===i)});gsap.set('.p-line',{scaleX:s.progress})}}});
 // 01 chat: bubbles pop in like a real conversation
 pt.from('.s1 .p-copy>*',{y:60,opacity:0,stagger:.08,duration:.4},0)
   .from('.s1 .p-vis',{y:80,rotationX:20,opacity:0,duration:.5},0)
   .from('.s1 .bub, .s1 .dots',{scale:.4,opacity:0,y:30,transformOrigin:function(i,t){return t.classList.contains('me')?'100% 100%':'0% 100%'},stagger:.18,duration:.3,ease:'back.out(2)'},.3)
 // 01 -> 02: wipe
   .to('.s1 .p-copy',{x:-120,opacity:0,duration:.4,ease:'power2.in'},1.4)
   .to('.s1 .p-vis',{clipPath:'inset(0 0 0 100% round 28px)',duration:.5,ease:'power2.inOut'},1.4)
   .set('.s2',{autoAlpha:1},1.6)
   .from('.s2 .p-vis',{clipPath:'inset(0 100% 0 0 round 28px)',duration:.5,ease:'power2.inOut'},1.6)
   .from('.s2 .p-copy>*',{x:80,opacity:0,stagger:.08,duration:.4},1.7)
   .from('.s2 .row',{x:-40,opacity:0,stagger:.15,duration:.3},2)
   .from('.s2 .tk',{scale:0,rotation:-180,stagger:.15,duration:.3,ease:'back.out(3)'},2.1)
   .from('.s2 .stamp',{scale:3.5,opacity:0,rotation:-40,duration:.3,ease:'power4.in'},2.6)
   .to('.s2 .p-vis',{x:6,duration:.04,repeat:3,yoyo:true,ease:'none'},2.9)
 // 02 -> 03: 3D flip
   .to('.s2 .p-copy',{y:-80,opacity:0,duration:.4,ease:'power2.in'},3.3)
   .to('.s2 .p-vis',{rotationY:-90,opacity:0,transformOrigin:'0% 50%',duration:.5,ease:'power2.in'},3.3)
   .set('.s3',{autoAlpha:1},3.7)
   .from('.s3 .p-vis',{rotationY:90,opacity:0,transformOrigin:'100% 50%',duration:.5,ease:'power2.out'},3.7)
   .from('.s3 .p-copy>*',{y:80,opacity:0,stagger:.08,duration:.4},3.8)
   .from('.s3 .cl',{scaleX:0,stagger:.08,duration:.25},4)
   .from('.s3 .pb i',{scaleX:0,duration:.6,ease:'none'},4.4)
   .fromTo(po2,{v:0},{v:100,duration:.6,ease:'none',onUpdate:function(){pPct.textContent=Math.round(po2.v)}},4.4)
   .from('.s3 .test',{rotationX:-90,opacity:0,stagger:.12,duration:.25},4.8)
 // 03 -> 04: zoom through
   .to('.s3',{scale:.6,opacity:0,filter:'blur(10px)',duration:.5,ease:'power2.in'},5.5)
   .set('.s4',{autoAlpha:1},5.8)
   .fromTo('.s4',{scale:1.6,opacity:0},{scale:1,opacity:1,duration:.5},5.8)
   .from('.s4 .p-copy>*',{y:60,opacity:0,stagger:.08,duration:.4},5.9)
   .from('.s4 .stars i',{opacity:0,stagger:{each:.008,from:'random'},duration:.15},6.0)
   .fromTo(cdObj,{v:3.99},{v:0,duration:.5,ease:'none',onUpdate:function(){cdEl.textContent=cdObj.v>=1?Math.floor(cdObj.v):'LIVE'}},6.0)
   .from('#cd',{scale:2,opacity:0,duration:.15},6.0)
   .to('#cd',{scale:1.15,duration:.1,yoyo:true,repeat:1},6.5)
   .from('.s4 .puffs i',{scale:0,opacity:0,stagger:.025,duration:.2},6.4)
   .to('.s4 .puffs i',{x:function(i){return (i-2.5)*46},y:-24,scale:2,opacity:0,duration:.5},6.55)
   .fromTo('.s4 .flame-w',{scaleY:.2},{scaleY:2.4,duration:.35},6.45)
   .to('.s4 .rk-w',{yPercent:-134,duration:.6,ease:'power3.out'},6.55)
   .to('.s4 .pad',{opacity:.25,duration:.4},6.6)
   .to('.s4 .flame-w',{scaleY:1.2,duration:.3},7.0)
   .from('.s4 .toast',{x:90,opacity:0,scale:.9,stagger:.12,duration:.3,ease:'back.out(1.6)'},6.85)
   .to({}, {duration:.4});
 return function(){
  cards.forEach(function(c){c.style.pointerEvents=''});
 };
});
mm.add('not all',function(){
  /* process – each step plays once on scroll */
 [1,2,3,4].forEach(function(n){
  var s='.s'+n,t=gsap.timeline({scrollTrigger:{trigger:s,start:'top 75%'}});
  t.from(s+' .p-copy>*',{y:40,opacity:0,stagger:.08,duration:.5});
  if(n===1)t.from(s+' .bub,'+s+' .dots',{scale:.5,opacity:0,y:20,stagger:.25,duration:.4,ease:'back.out(2)'},'-=.2');
  if(n===2)t.from(s+' .row',{x:-30,opacity:0,stagger:.15,duration:.4}).from(s+' .stamp',{scale:3,opacity:0,rotation:-40,duration:.4,ease:'power4.in'});
  if(n===3){var o={v:0},pe2=$('#pPct');t.from(s+' .cl',{scaleX:0,stagger:.08,duration:.3}).from(s+' .pb i',{scaleX:0,duration:.8}).to(o,{v:100,duration:.8,onUpdate:function(){pe2.textContent=Math.round(o.v)}},'<').from(s+' .test',{rotationX:-90,opacity:0,stagger:.15,duration:.3});}
  if(n===4)t.from(s+' .puffs i',{scale:0,opacity:0,stagger:.05,duration:.3}).to(s+' .rk-w',{y:-120,duration:1,ease:'power3.out'}).to(s+' .puffs i',{scale:2,opacity:0,y:-20,duration:.6},'<').from(s+' .toast',{x:60,opacity:0,stagger:.15,duration:.4,ease:'back.out(1.6)'},'-=.4');
 });
 gsap.from('#stText .wd',{opacity:.12,y:20,stagger:.06,scrollTrigger:{trigger:'.statement',start:'top 75%',end:'center center',scrub:1}});
 gsap.from('#stSub .sw',{opacity:0,yPercent:100,rotationX:-80,stagger:.04,scrollTrigger:{trigger:'#stSub',start:'top 90%',end:'top 55%',scrub:1}});
 gsap.from('#stSub .ul',{scaleX:0,scrollTrigger:{trigger:'#stSub',start:'top 60%',end:'top 45%',scrub:1}});
 var po={v:0},pe=$('#pct');gsap.to(po,{v:20,duration:1.2,ease:'power2.out',onUpdate:function(){pe.textContent=Math.round(po.v)},scrollTrigger:{trigger:'#stSub',start:'top 75%'}});
 gsap.utils.toArray('.wcard').forEach(function(el){
  gsap.fromTo(el,{scale:.82,opacity:0,y:80,rotationX:12},{scale:1,opacity:1,y:0,rotationX:0,ease:'power2.out',scrollTrigger:{trigger:el,start:'top 95%',end:'top 50%',scrub:1}});
 });
});

/* tech: pinned tower on wide + tall screens, simple scroll-in everywhere else */
mm.add('all',function(){
 /* tech – layers drop in and stack into a tower */
 var slabs=$$('.slab'),lis=$$('#layers li'),sn=slabs.length,G=techGap;
 gsap.set('#tower',{rotationX:58,rotationZ:-45});
 var tt=gsap.timeline({scrollTrigger:{trigger:'.tech',start:'top top',end:'+='+(sn*45+40)+'%',pin:true,scrub:1,anticipatePin:1,refreshPriority:10,
  onUpdate:function(s){var t=tt.time(),i=Math.min(sn-1,Math.floor((t-.1)/.8));lis.forEach(function(l,k){l.classList.toggle('on',k===i&&t<sn*.8+.2);l.classList.toggle('done',k<i||t>=sn*.8+.2)})}}});
 slabs.forEach(function(s,i){
  tt.fromTo(s,{z:900+i*G,opacity:0,rotationZ:i%2?25:-25},{z:i*G,opacity:1,rotationZ:0,duration:.7,ease:'bounce.out'},i*.8)
    .fromTo('.t-halo',{scale:1},{scale:1.15,duration:.15,yoyo:true,repeat:1,immediateRender:false},i*.8+.55);
 });
 tt.fromTo('#tower',{rotationZ:-45},{rotationZ:-20,duration:1.2,ease:'power1.inOut'},sn*.8)
   .fromTo('.cap-s',{y:20,opacity:0},{y:0,opacity:1,duration:.3},sn*.8+.1)
   .fromTo('.cap-b .cw>span',{yPercent:110,rotation:6},{yPercent:0,rotation:0,stagger:.08,duration:.4,ease:'back.out(1.6)'},sn*.8+.25)
   .fromTo('.cap-ul path',{strokeDashoffset:1,opacity:0},{strokeDashoffset:0,opacity:1,duration:.4},sn*.8+.7)
   .to({}, {duration:.3});
});
mm.add('not all',function(){
 gsap.set('#tower',{rotationX:58,rotationZ:-45});
 gsap.fromTo('.slab',{z:function(i){return 700+i*techGap},opacity:0},{z:function(i){return i*techGap},opacity:1,stagger:.25,duration:.8,ease:'bounce.out',scrollTrigger:{trigger:'.tower-w',start:'top 70%'}});
 gsap.from('#layers li>*',{x:60,opacity:0,stagger:.08,duration:.6,scrollTrigger:{trigger:'#layers',start:'top 85%'}});
 gsap.timeline({scrollTrigger:{trigger:'#tCap',start:'top 85%'}}).from('.cap-s',{y:20,opacity:0,duration:.4}).from('.cap-b .cw>span',{yPercent:110,stagger:.08,duration:.5,ease:'back.out(1.6)'}).from('.cap-ul path',{strokeDashoffset:1,opacity:0,duration:.6},'-=.2');
});


/* odoo apps story: pinned launcher on wide + tall screens */
mm.add('all',function(){
 root.classList.add('apps-pinned');
 var la=$$('.l-app'),chs=$$('.chap'),N=chs.length-1,T0=1.2,prog=$$('.a-prog span'),bar=$('.a-prog b i');
 gsap.set(chs,{autoAlpha:0});
 var at=gsap.timeline({scrollTrigger:{trigger:'.apps',start:'top top',end:'+='+(N*70+120)+'%',pin:true,scrub:1,anticipatePin:1,refreshPriority:40,
  onUpdate:function(s){var t=at.time(),k=Math.max(0,Math.min(N-1,Math.floor(t-T0)));prog.forEach(function(e,i){e.classList.toggle('on',i===k&&t<T0+N)});bar.style.transform='scaleX('+Math.min(1,Math.max(0,(t-T0)/N))+')'}}});
 at.fromTo('#launcher',{scale:.82,rotationX:22,y:80,opacity:0,transformPerspective:1400},{scale:1,rotationX:0,y:0,opacity:1,duration:.6,ease:'power3.out'},0)
   .fromTo(la,{y:90,scale:0,rotation:function(){return gsap.utils.random(-50,50)},opacity:0},{y:0,scale:1,rotation:0,opacity:1,stagger:{each:.035,from:'random'},duration:.55,ease:'back.out(1.7)'},.2)
   .fromTo('.a-prog',{opacity:0,y:20},{opacity:1,y:0,duration:.3},.8);
 for(var k=0;k<N;k++){
  (function(k){var t=T0+k,g=String(k+1);
   at.to(la,{opacity:function(i){return la[i].dataset.g===g?1:.2},scale:function(i){return la[i].dataset.g===g?1.12:.9},duration:.35,ease:'power2.out',
     onStart:function(){la.forEach(function(a){a.classList.toggle('lit',a.dataset.g===g)})},onReverseComplete:function(){if(k===0)la.forEach(function(a){a.classList.remove('lit')})}},t);
   if(k>0)at.to(chs[k-1],{autoAlpha:0,y:-50,duration:.3},t);
   at.fromTo(chs[k],{autoAlpha:0,y:50},{autoAlpha:1,y:0,duration:.35},t+.08)
     .fromTo(chs[k].querySelectorAll('.proof span'),{y:16,opacity:0},{y:0,opacity:1,stagger:.05,duration:.25,immediateRender:false},t+.25);
  })(k);
 }
 var tf=T0+N;
 at.to(la,{opacity:1,scale:1,duration:.4,onStart:function(){la.forEach(function(a){a.classList.remove('lit')})}},tf)
   .to(chs[N-1],{autoAlpha:0,y:-50,duration:.3},tf)
   .fromTo(chs[N],{autoAlpha:0,y:50},{autoAlpha:1,y:0,duration:.4},tf+.1)
   .to(la,{y:-12,duration:.15,stagger:{each:.025,from:'start'},yoyo:true,repeat:1},tf+.3)
   .to({}, {duration:.4});
 return function(){root.classList.remove('apps-pinned')};
});
mm.add('not all',function(){
 gsap.fromTo('.l-app',{y:40,scale:.4,opacity:0},{y:0,scale:1,opacity:1,stagger:{each:.04,from:'random'},duration:.6,ease:'back.out(1.7)',scrollTrigger:{trigger:'#launcher',start:'top 80%'}});
 gsap.utils.toArray('.chap').forEach(function(c){gsap.from(c,{y:50,opacity:0,duration:.7,ease:'power3.out',scrollTrigger:{trigger:c,start:'top 88%'}})});
});


/* working with me – bento animations */
(function(){
 var cards=gsap.utils.toArray('.bc');
 gsap.fromTo(cards,{y:70,opacity:0,scale:.94},{y:0,opacity:1,scale:1,duration:.9,ease:'power3.out',stagger:{each:.09,from:'start'},clearProps:'transform',scrollTrigger:{trigger:'.bn',start:'top 82%'}});
 var r={v:0},el=$('#bnRate');
 ScrollTrigger.create({trigger:'.bc-rate',start:'top 80%',once:true,onEnter:function(){gsap.to(r,{v:10,duration:1.5,ease:'power3.out',onUpdate:function(){el.textContent=Math.round(r.v)}})}});
 gsap.from('.bc-list li',{x:-20,opacity:0,stagger:.1,duration:.5,delay:.4,scrollTrigger:{trigger:'.bc-rate',start:'top 80%'}});
 gsap.from('.bc-ways-g div',{y:24,opacity:0,stagger:.08,duration:.5,ease:'back.out(1.6)',scrollTrigger:{trigger:'.bc-ways',start:'top 85%'}});
 gsap.from('.bc-chips span',{scale:.8,opacity:0,stagger:.03,duration:.35,ease:'back.out(2)',scrollTrigger:{trigger:'.bn',start:'top 60%'}});
 if(matchMedia('(pointer:fine)').matches)cards.forEach(function(c){c.addEventListener('mousemove',function(e){var b=c.getBoundingClientRect();c.style.setProperty('--mx',(e.clientX-b.left)+'px');c.style.setProperty('--my',(e.clientY-b.top)+'px')})});
})();

/* ===== section zoom in / out ===== */
gsap.utils.toArray('.zoom').forEach(function(el){
 gsap.fromTo(el,{scale:.86,opacity:0,y:60},{scale:1,opacity:1,y:0,ease:'power2.out',
  scrollTrigger:{trigger:el,start:'top 95%',end:'top 60%',scrub:1}});
});

/* contact – simple reveal */
gsap.timeline({scrollTrigger:{trigger:'#contact',start:'top 70%'}})
 .from('.c-info>*',{y:30,opacity:0,stagger:.1,duration:.7,ease:'power3.out'})
 .from('.c-form',{y:40,opacity:0,duration:.8,ease:'power3.out',clearProps:'transform'},'<-.4');
$$('.mk-chip').forEach(function(c,k){c.classList.add('mk-float');c.style.animationDelay=(-k*1.3)+'s'});
ScrollTrigger.sort();ScrollTrigger.refresh();
addEventListener('load',function(){ScrollTrigger.sort();ScrollTrigger.refresh()});
})();
