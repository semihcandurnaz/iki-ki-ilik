// İkimiz – oda, lobi ve oyun akışı. Oda sahibi (host) oyun durumunun tek sahibidir.
import * as N from './net.js';
import {GAMES,GROUPS} from './games.js';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $=s=>document.querySelector(s);
const app=$('#app');
const store={get(k,d){try{return JSON.parse(localStorage.getItem('ikimiz-'+k))??d}catch(e){return d}},set(k,v){try{localStorage.setItem('ikimiz-'+k,JSON.stringify(v))}catch(e){}}};
const G=id=>GAMES.find(g=>g.id===id);

let me=null;                         // 'h' (oda sahibi) | 'g' (katılan)
let L=null;                          // ortak durum: {names, game, gs, score, tally, ver}
let offset=0;                        // host saati - yerel saat
const myName=()=>store.get('name','');
const name=w=>(L&&L.names[w])||(w===me?myName()||'Sen':'Partnerin');
const now=()=>Date.now()+(me==='g'?offset:0);

// ---------- host tarafı ----------
function hostInit(){L={names:{h:myName()||'Ben',g:''},game:null,gs:null,score:{h:0,g:0},tally:{},ver:0}}
const ctx=()=>({award:(w,n)=>{L.score[w]+=n;const t=L.tally[L.game]||(L.tally[L.game]={h:0,g:0});t[w]+=n},names:{h:name('h'),g:name('g')},now:()=>Date.now()});
function dispatch(a,who){
  if(a.k==='__pick'){const g=G(a.id);if(!g)return;L.game=g.id;L.gs=g.init();}
  else if(a.k==='__lobby'){L.game=null;L.gs=null}
  else if(L.game){const g=G(L.game);L.gs=g.reduce(L.gs,a,who,ctx())}
  L.ver++;broadcast();render();
}
function broadcast(){N.send('sync',{L,hostNow:Date.now()})}
setInterval(()=>{if(me!=='h'||!L||!L.game)return;const g=G(L.game);if(g.tick&&g.tick(L.gs,Date.now()))dispatch({k:'tick'},'h')},400);

// ---------- eylem ----------
function act(a){if(me==='h')dispatch(a,'h');else N.send('act',{a})}

// ---------- mesajlar ----------
N.on('hello',m=>{if(me!=='h')return;L.names.g=String(m.name||'Partnerin').slice(0,20);L.ver++;broadcast();render()});
N.on('act',m=>{if(me==='h'&&m.a)dispatch(m.a,'g')});
N.on('sync',m=>{if(me!=='g')return;if(L&&m.L.ver<L.ver&&m.L.ver!==0)return;offset=m.hostNow-Date.now();L=m.L;render()});
N.on('rename',m=>{if(me==='h'){L.names.g=String(m.name).slice(0,20);L.ver++;broadcast();render()}});
N.on('ink',m=>{const root=$('#gameRoot');if(root&&L&&L.game){const g=G(L.game);g.onMsg&&g.onMsg(root,m,L.gs)}});
N.on('__connected',()=>{lastGame=null;if(me==='g')N.send('hello',{name:myName()||'Partnerin'});else{broadcast()}render()});
N.on('__disconnected',()=>{lastGame=null;render()});
N.on('__full',()=>{screen='home';err='Bu odada zaten iki kişi var.';render()});
N.onStatus(()=>render());

// ---------- ekranlar ----------
let screen='home',err='',busy=false;
const qsCode=new URLSearchParams(location.search).get('oda');
function shareURL(){const u=new URL(location.href);u.search='';u.hash='';u.searchParams.set('oda',N.net.code);if(N.net.mode==='yerel')u.searchParams.set('yerel','1');return u.toString()}

function render(){
  if(screen==='home')return home();
  if(!N.net.connected&&!L?.names?.g&&me==='h')return waiting();
  if(me==='g'&&!L)return connecting();
  if(L&&L.game)return game();
  return lobby();
}
function shell(inner,{back=false}={}){
  const conn=N.net.connected;
  app.innerHTML=`<header class="top"><a class="logo" href="./" aria-label="Ana sayfa"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 27s-11-6.6-11-14a6 6 0 0 1 11-3.3A6 6 0 0 1 27 13c0 7.4-11 14-11 14z"/></svg><span>İkimiz</span></a>
    ${me?`<div class="who"><span class="dot ${conn?'on':''}"></span>${conn?`${esc(name('h'))} & ${esc(name('g'))}`:'bağlantı yok'}<span class="code">Oda ${esc(N.net.code)}</span></div>`:''}</header>
   ${me&&!conn&&L&&L.names.g?`<div class="banner">Bağlantı koptu. ${me==='g'?'<button class="btn sm" id="rejoin">Yeniden bağlan</button>':'Partnerin aynı kodla tekrar katılabilir.'}</div>`:''}
   <main class="wrap">${inner}</main><footer class="foot">İkimiz · Yapımcı: <b>Semih Can Durnaz</b></footer>`;
  const rj=$('#rejoin');if(rj)rj.onclick=()=>N.rejoin();
}
function home(){
  shell(`<section class="hero"><h1>İkimiz için oyunlar</h1><p class="lead">Aynı anda, kendi telefonlarınızdan oynayın. Biriniz oda kurar, diğeri kodu girer ya da gelen linke dokunur.</p></section>
   <section class="card">
    <label for="nm" class="lbl">Adın</label><input id="nm" maxlength="20" autocomplete="given-name" value="${esc(myName())}" placeholder="Örn. Semih">
    ${qsCode?`<p class="note">Sana <b>${esc(qsCode)}</b> kodlu bir oda daveti geldi.</p><button class="btn pri big" id="jq">Odaya katıl</button>`:''}
    <div class="two"><div><h2>Oda kur</h2><p class="muted">Kod oluşur, partnerine gönderirsin.</p><button class="btn ${qsCode?'':'pri'} big" id="mk" ${busy?'disabled':''}>Oda oluştur</button></div>
     <div><h2>Odaya katıl</h2><form id="jf" class="row"><label class="vh" for="cd">Oda kodu</label><input id="cd" maxlength="5" placeholder="KOD" autocomplete="off" style="text-transform:uppercase;letter-spacing:.2em"><button class="btn" ${busy?'disabled':''}>Katıl</button></form></div></div>
    ${err?`<p class="err" role="alert">${esc(err)}</p>`:''}
   </section>
   <section class="games-pre">${GROUPS.map(([t,ids])=>`<div><h3>${t}</h3><ul>${ids.map(id=>`<li>${esc(G(id).name)}</li>`).join('')}</ul></div>`).join('')}</section>`);
  const nm=$('#nm');nm.oninput=()=>store.set('name',nm.value.trim());
  const need=()=>{if(!nm.value.trim()){err='Önce adını yaz.';home();$('#nm').focus();return false}store.set('name',nm.value.trim());return true};
  $('#mk').onclick=async()=>{if(!need())return;busy=true;err='';me='h';hostInit();
    for(let i=0;i<4;i++){try{await N.host(N.newCode());break}catch(e){if(e.kod!=='dolu'){fail(e);return}}}
    busy=false;screen='room';render()};
  const join=async code=>{if(!need())return;code=String(code||'').trim().toUpperCase();if(code.length<4){err='Kodu kontrol et.';return home()}
    busy=true;err='';me='g';L=null;screen='room';render();try{await N.join(code)}catch(e){fail(e)}busy=false;render()};
  $('#jf').onsubmit=e=>{e.preventDefault();join($('#cd').value)};
  const jq=$('#jq');if(jq)jq.onclick=()=>join(qsCode);
}
function fail(e){busy=false;me=null;L=null;screen='home';err=e.kod==='lib'?'Bağlantı bileşeni yüklenemedi. Sayfayı yenile; sorun sürerse farklı bir tarayıcı dene.':e.kod==='yok'?'Bu kodla açık bir oda bulunamadı. Kodu kontrol et; oda sahibinin sayfası açık olmalı.':e.kod==='ag'?'Bağlantı sunucusuna ulaşılamadı. İnternetini kontrol edip tekrar dene.':'Bağlantı kurulamadı, tekrar dene.';render()}
function waiting(){const url=shareURL(),msg=`İkimiz'de oyun oynayalım mı? Oda kodu: ${N.net.code}\n${url}`;
  shell(`<section class="card center-t"><p class="muted">Oda kodun</p><div class="bigcode">${esc(N.net.code)}</div>
    <p>Bu kodu ya da aşağıdaki linki partnerine gönder. O katıldığında oyunlar açılacak.</p>
    <div class="row center"><a class="btn pri" href="https://wa.me/?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">WhatsApp ile gönder</a><button class="btn" id="cp">Linki kopyala</button></div>
    <p class="link-t">${esc(url)}</p><p class="muted sm">${N.net.mode==='yerel'?'Yerel test modu: aynı tarayıcıda ikinci bir sekmede açın.':'Bu sayfayı açık tut; kapatırsan oda kapanır.'}</p><div class="pulse" aria-hidden="true"></div><p class="muted">Partnerin bekleniyor…</p></section>`);
  $('#cp').onclick=async()=>{try{await navigator.clipboard.writeText(url);$('#cp').textContent='Kopyalandı'}catch(e){$('#cp').textContent='Kopyalanamadı, linki elle seç'}};
}
function connecting(){shell(`<section class="card center-t"><div class="pulse" aria-hidden="true"></div><p>Odaya bağlanılıyor…</p><p class="muted sm">Oda kodu ${esc(N.net.code)}</p></section>`)}
function lobby(){
  shell(`<section class="lobby-h"><div class="pair"><span class="av ah">${esc(name('h').slice(0,1).toLocaleUpperCase('tr-TR'))}</span><span class="av ag">${esc((name('g')||'?').slice(0,1).toLocaleUpperCase('tr-TR'))}</span></div>
     <div><h1>${esc(name('h'))} & ${esc(name('g')||'…')}</h1><p class="muted">Bir oyun seçin; ikinizin ekranında da açılır.</p></div>
     <div class="tot"><div><b>${L.score[me]}</b><span>sen</span></div><div><b>${L.score[me==='h'?'g':'h']}</b><span>${esc(name(me==='h'?'g':'h'))}</span></div></div></section>
   ${GROUPS.map(([t,ids])=>`<h2 class="grp">${t}</h2><div class="glist">${ids.map(id=>{const g=G(id),tl=L.tally[id];return `<button class="gcard g-${id}" data-g="${id}"><span class="gi" aria-hidden="true">${GICON[id]}</span><b>${esc(g.name)}</b><small>${esc(g.desc)}</small>${tl?`<em>${tl[me]} – ${tl[me==='h'?'g':'h']}</em>`:''}</button>`}).join('')}</div>`).join('')}`);
  app.querySelectorAll('.gcard').forEach(b=>b.onclick=()=>act({k:'__pick',id:b.dataset.g}));
}
let lastGame=null;
function game(){
  const g=G(L.game),o=me==='h'?'g':'h',tl=L.tally[g.id]||{h:0,g:0};
  let root=$('#gameRoot');
  if(lastGame!==g.id||!root){if(root)clearInterval(root._tm);lastGame=g.id;
    shell(`<section class="game-h"><button class="btn sm" id="back">← Oyunlar</button><h1>${esc(g.name)}</h1><div class="gscore"><span>Sen <b id="sMe">${tl[me]}</b></span><span><b id="sO">${tl[o]}</b> ${esc(name(o))}</span></div></section><section class="card game" id="gameRoot"></section>`);
    root=$('#gameRoot');$('#back').onclick=()=>act({k:'__lobby'})}
  else{$('#sMe').textContent=tl[me];$('#sO').textContent=tl[o]}
  g.view(root,L.gs,{me,other:o,name,act,send:N.send,now});
}
const GICON={xox:'<svg viewBox="0 0 40 40"><path d="M8 8l10 10M18 8L8 18"/><circle cx="28" cy="28" r="6"/><path d="M4 22h32M22 4v32" opacity=".35"/></svg>',
 c4:'<svg viewBox="0 0 40 40"><circle cx="10" cy="30" r="5"/><circle cx="20" cy="30" r="5"/><circle cx="20" cy="20" r="5"/><circle cx="30" cy="30" r="5"/></svg>',
 rps:'<svg viewBox="0 0 40 40"><circle cx="13" cy="27" r="6"/><circle cx="27" cy="27" r="6"/><path d="M16 22L30 6M24 22L10 6"/></svg>',
 draw:'<svg viewBox="0 0 40 40"><path d="M8 32l4-1 18-18-3-3-18 18z"/><path d="M6 36c8-4 16 2 28-4"/></svg>',
 chain:'<svg viewBox="0 0 40 40"><rect x="5" y="14" width="16" height="12" rx="6"/><rect x="19" y="14" width="16" height="12" rx="6"/></svg>',
 about:'<svg viewBox="0 0 40 40"><path d="M20 33s-12-7-12-15a6.5 6.5 0 0 1 12-3.5A6.5 6.5 0 0 1 32 18c0 8-12 15-12 15z"/><path d="M18 17a2.5 2.5 0 1 1 3 2.4c-1 .4-1 1-1 2"/></svg>',
 wyr:'<svg viewBox="0 0 40 40"><path d="M20 34V20M20 20L8 8M20 20L32 8M8 8v6M8 8h6M32 8v6M32 8h-6"/></svg>'};

render();
