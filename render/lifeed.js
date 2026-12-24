/* Cms-Edm : fil LinkedIn natif, alimenté par les données SociableKIT (synchronisées par leur service)
   et par les posts ajoutés à la main ou par le skill de mise à jour (champ « ajouts » de la section),
   dédoublonné, classé par année, avec posts masquables depuis l'éditeur. */
(function(){
const FEED='https://data.accentapi.com/feed/';
const E=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const key=u=>{const m=String(u||'').match(/(\d{15,})/);return m?m[1]:u;};
const MOIS=['janv.','févr.','mars','avr.','mai','juin','juil.','août','sept.','oct.','nov.','déc.'];
function fdate(s){const d=new Date(String(s).replace(' ','T'));return isNaN(d)?'':d.getDate()+' '+MOIS[d.getMonth()]+' '+d.getFullYear();}
function prep(posts){
 // regroupe les republications d'un même post (même adresse) et garde l'original
 const by={};posts.forEach(p=>{const k=key(p.post_url);const cur=by[k];if(!cur||(cur.reposted==='1'&&p.reposted!=='1'))by[k]=p;else if(!(cur.thumbnail_url||cur.thumbnail)&&(p.thumbnail_url||p.thumbnail))by[k]={...cur,thumbnail_url:p.thumbnail_url||p.thumbnail};});
 // second filet : même jour et même début de texte = même post (identifiants LinkedIn différents selon la source)
 const tx=p=>String(p.post_date_time).slice(0,10)+'|'+String(p.raw_text||p.description_raw||'').replace(/\s+/g,' ').trim().slice(0,60).toLowerCase();
 const seen={};Object.keys(by).forEach(k=>{const t=tx(by[k]);if(t.length<16)return;if(seen[t]){const a=by[seen[t]],b=by[k];if(!(a.thumbnail_url||a.thumbnail)&&(b.thumbnail_url||b.thumbnail))a.thumbnail_url=b.thumbnail_url||b.thumbnail;delete by[k];}else seen[t]=k;});
 return Object.values(by).sort((a,b)=>String(b.post_date_time).localeCompare(String(a.post_date_time)));}
function card(p,edit,hidden,custom){
 const txt=(p.raw_text||p.description_raw||'').trim();const short=txt.length>320?txt.slice(0,300).replace(/\s+\S*$/,'')+'…':txt;
 const img=custom||p.thumbnail_url||p.thumbnail||'';
 return `<article class="lin-card${hidden?' lin-hidden':''}" data-id="${E(p.id)}">
  ${img?`<a class="lin-img" href="${E(p.post_url)}" target="_blank" rel="noopener"><img src="${E(img)}" alt="" loading="lazy"></a>`:''}
  <div class="lin-body"><div class="lin-meta"><span class="li-mark">in</span><span class="lin-who">${E(p.profile_name||'')}</span><time>${fdate(p.post_date_time)}</time>${p.reposted==='1'?'<span class="lin-rep">Republication</span>':''}</div>
  <p>${E(short).replace(/\n/g,'<br>')}</p>
  <div class="lin-foot"><a href="${E(p.post_url)}" target="_blank" rel="noopener">Lire sur LinkedIn →</a><span>${+p.likes_count?'♥ '+E(p.likes_count):''}${+p.comments_count?' · 💬 '+E(p.comments_count):''}</span></div>
  ${edit?`<div class="lin-tools"><button type="button" class="lin-mask" data-limask="${E(p.id)}">${hidden?'Afficher sur le site':'Masquer sur le site'}</button><button type="button" class="lin-mask" data-liimg="${E(p.id)}">${img?'Changer l\'image':'Ajouter une image'}</button>${custom?`<button type="button" class="lin-mask" data-liimgdel="${E(p.id)}">Image d\'origine</button>`:''}</div>`:''}</div></article>`;}
async function init(el){
 if(el.dataset.ready)return;el.dataset.ready='1';
 const id=el.dataset.sk,edit=!!el.closest('.editing');let masques=[],images={},ajouts=[];try{masques=JSON.parse(el.dataset.masques||'[]');images=JSON.parse(el.dataset.images||'{}')||{};ajouts=JSON.parse(el.dataset.ajouts||'[]')||[];}catch(e){}
 // plusieurs fils possibles (fil actuel puis anciens fils servant d'archive) : fusionnés et dédoublonnés
 const ids=String(id).split(/[^0-9]+/).filter(Boolean);let all=[];
 await Promise.all(ids.map(async(x,i)=>{try{const r=await fetch(FEED+x+'.json?nocache='+Math.floor(Date.now()/600000));const d=r.ok?await r.json():null;if(d&&Array.isArray(d.posts))all[i]=d.posts;}catch(e){}}));
 // archive locale des fils SociableKIT (copie de précaution, hébergée avec le site)
 let archive=[];for(const u of [new URL('img/linkedin/archive/archive.json',document.baseURI).href,'https://ecole-edm.fr/img/linkedin/archive/archive.json']){try{const r=await fetch(u);if(r.ok){const d=await r.json();if(Array.isArray(d)){archive=d;break;}}}catch(e){}}
 // posts relevés directement sur LinkedIn (skill de mise à jour), en complément des fils SociableKIT
 const data={posts:[].concat(...all.filter(Boolean),ajouts,archive)};
 if(!data.posts.length){el.innerHTML='<p class="lin-empty">Les publications LinkedIn ne peuvent pas être affichées pour le moment.</p>';return;}
 let posts=prep(data.posts);if(!edit)posts=posts.filter(p=>!masques.includes(String(p.id)));
 const years=[...new Set(posts.map(p=>String(p.post_date_time).slice(0,4)))].filter(Boolean);
 let cur=el.dataset.year&&years.includes(el.dataset.year)?el.dataset.year:years[0];
 const draw=()=>{el.dataset.year=cur;
  el.innerHTML=`<div class="lin-years" role="tablist">${years.map(y=>`<button type="button" role="tab" class="${y===cur?'on':''}" data-y="${y}">${y}<small>${posts.filter(p=>String(p.post_date_time).startsWith(y)&&(edit?!masques.includes(String(p.id)):true)).length}</small></button>`).join('')}</div>
  <div class="lin-grid">${posts.filter(p=>String(p.post_date_time).startsWith(cur)).map(p=>card(p,edit,masques.includes(String(p.id)),images[String(p.id)])).join('')}</div>`;
  el.querySelectorAll('[data-y]').forEach(b=>b.onclick=()=>{cur=b.dataset.y;draw();});};
 draw();}
window.liFeedInit=function(root){(root||document).querySelectorAll('.li-native[data-sk]').forEach(init);};
if(document.readyState!=='loading')window.liFeedInit();else document.addEventListener('DOMContentLoaded',()=>window.liFeedInit());
})();
