// Aşgım – oda, lobi ve oyun akışı. Oda sahibi (host) oyun durumunun tek sahibidir.
import * as N from './net.js';
import {GAMES,GROUPS,BADGES} from './games.js';
import * as FX from './fx.js';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $=s=>document.querySelector(s);
const app=$('#app');
const store={get(k,d){try{return JSON.parse(localStorage.getItem('ikimiz-'+k))??d}catch(e){return d}},set(k,v){try{localStorage.setItem('ikimiz-'+k,JSON.stringify(v))}catch(e){}}};
const G=id=>GAMES.find(g=>g.id===id);

let me=null;                         // 'h' (oda sahibi) | 'g' (katılan); tek telefonda sıradaki oyuncu
let LOCAL=false;                     // tek telefonda iki kişi (internet gerekmez)
let L=null;                          // ortak durum: {names, game, gs, score, tally, ver}
let offset=0;                        // host saati - yerel saat
// Uygulama (Android/iOS) içinde sayfa https://localhost'tan açılır; davet linki herkesin açabileceği web adresine gitmeli.
const PUBLIC_URL='https://semihcandurnaz.github.io/iki-ki-ilik/';
const IN_APP=!!(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform());
const cleanName=n=>String(n||'').replace(/\s+/g,' ').trim().slice(0,20);
const myName=()=>cleanName(store.get('name',''));
const name=w=>(L&&L.names[w])||(w===me?myName()||'Sen':'Partnerin');
const now=()=>Date.now()+(me==='g'&&!LOCAL?offset:0);
const isHost=()=>me==='h'||LOCAL;

// ---------- kalıcı istatistik: puan, seviye, rozet (bu cihaz) ----------
const LEVELS=[[0,'Yeni tanışan'],[30,'Göz göze'],[80,'İlk buluşma'],[160,'Flört'],[300,'Sevgili'],[500,'Can yoldaşı'],[800,'Kader ortağı'],[1200,'Ruh eşi'],[1800,'Efsane çift'],[2600,'Aşgım ötesi']];
const stats=()=>store.get('stats',{pts:0,wins:0,badges:[]});
const saveStats=st=>store.set('stats',st);
function level(pts){let i=0;while(i<LEVELS.length-1&&pts>=LEVELS[i+1][0])i++;const cur=LEVELS[i][0],nx=LEVELS[i+1]?.[0];return {i,ad:LEVELS[i][1],next:nx,need:nx?nx-pts:0,p:nx?(pts-cur)/(nx-cur):1}}
let seenEv=-1;
// oda sahibinden gelen olayları (puan, galibiyet, rozet) işle: animasyon + kalıcı kayıt
function processEvents(){
  if(!L||!L.ev)return;
  if(seenEv<0||L.evn<seenEv){seenEv=L.evn;return}
  const fresh=L.ev.filter(e=>e.id>seenEv);seenEv=L.evn;if(!fresh.length)return;
  const owner=LOCAL?'h':me,st=stats();let changed=false;const lv0=level(st.pts).i;
  fresh.forEach((e,k)=>{
    if(e.t==='pts'){FX.pointPop(e.n,e.label,e.w,LOCAL||e.w!==me?name(e.w):'',k);if(e.w===owner){st.pts=Math.max(0,st.pts+e.n);changed=true}}
    else if(e.t==='win'&&e.w===owner){st.wins++;changed=true}
    else if(e.t==='badge'){const b=BADGES[e.b];if(!b)return;
      if(e.w===owner&&!st.badges.includes(e.b)){st.badges.push(e.b);changed=true;FX.toast(`${b.i} Yeni rozet: <b>${b.ad}</b>`,b.ac)}
      else if(LOCAL&&e.w!==owner)FX.toast(`${b.i} ${esc(name(e.w))}: <b>${b.ad}</b>`,b.ac)}});
  for(const [id,lim] of [['yuz',100],['bin',1000]])if(st.pts>=lim&&!st.badges.includes(id)){st.badges.push(id);const b=BADGES[id];FX.toast(`${b.i} Yeni rozet: <b>${b.ad}</b>`,b.ac);changed=true}
  const lv1=level(st.pts);if(lv1.i>lv0)FX.toast(`Seviye atladın: <b>${lv1.ad}</b>`,'Toplam '+st.pts+' puan');
  if(changed)saveStats(st);
}

// ---------- host tarafı ----------
function hostInit(g2=''){L={names:{h:myName()||'Ben',g:g2},local:LOCAL,game:null,gs:null,score:{h:0,g:0},tally:{},ver:0,ev:[],evn:0,badges:{h:[],g:[]},wst:{h:0,g:0},wins:{h:0,g:0}}}
const pushEv=e=>{e.id=++L.evn;L.ev.push(e);if(L.ev.length>40)L.ev.splice(0,L.ev.length-40)};
const badge=(w,id)=>{if(!BADGES[id]||L.badges[w].includes(id))return;L.badges[w].push(id);pushEv({t:'badge',w,b:id})};
const ctx=()=>({
  award:(w,n,label='')=>{if(!n)return;L.score[w]=Math.max(0,L.score[w]+n);const t=L.tally[L.game]||(L.tally[L.game]={h:0,g:0});t[w]=Math.max(0,t[w]+n);pushEv({t:'pts',w,n,label})},
  // galibiyet: seri takibi, ilk zafer ve üst üste 3 galibiyet bonusu
  win:w=>{const o=w==='h'?'g':'h';L.wins[w]++;L.wst[w]++;L.wst[o]=0;pushEv({t:'win',w});badge(w,'ilk');
    if(L.wst[w]===3){badge(w,'seri3');L.score[w]+=2;const t=L.tally[L.game]||(L.tally[L.game]={h:0,g:0});t[w]+=2;pushEv({t:'pts',w,n:2,label:'3 galibiyet serisi'})}},
  badge,names:{h:name('h'),g:name('g')},now:()=>Date.now()});
function dispatch(a,who){
  if(a.k==='__pick'){const g=G(a.id);if(!g)return;L.game=g.id;L.gs=g.init();}
  else if(a.k==='__lobby'){L.game=null;L.gs=null}
  else if(L.game){const g=G(L.game);L.gs=g.reduce(L.gs,a,who,ctx())}
  L.ver++;broadcast();render();
}
function broadcast(){if(!LOCAL)N.send('sync',{L,hostNow:Date.now()})}
setInterval(()=>{if(!isHost()||!L||!L.game)return;const g=G(L.game);if(g.tick&&g.tick(L.gs,Date.now()))dispatch({k:'tick'},'h')},400);

// ---------- eylem ----------
function act(a){if(LOCAL)dispatch(a,me);else if(me==='h')dispatch(a,'h');else N.send('act',{a})}

// ---------- mesajlar ----------
N.on('hello',m=>{if(me!=='h')return;L.names.g=String(m.name||'Partnerin').slice(0,20);L.ver++;broadcast();render()});
N.on('act',m=>{if(me==='h'&&m.a)dispatch(m.a,'g')});
N.on('sync',m=>{if(me!=='g'||LOCAL)return;if(L&&m.L.ver<L.ver&&m.L.ver!==0)return;offset=m.hostNow-Date.now();L=m.L;render()});
N.on('rename',m=>{if(me==='h'){L.names.g=String(m.name).slice(0,20);L.ver++;broadcast();render()}});
N.on('ink',m=>{const root=$('#gameRoot');if(root&&L&&L.game){const g=G(L.game);g.onMsg&&g.onMsg(root,m,L.gs)}});
N.on('__connected',()=>{lastGame=null;if(me==='g')N.send('hello',{name:myName()||'Partnerin'});else{broadcast()}render()});
N.on('__disconnected',()=>{lastGame=null;render()});
N.on('__full',()=>{screen='home';err='Bu odada zaten iki kişi var.';render()});
// Android geri tuşu: oyundan lobiye, lobiden ana sayfaya, ana sayfadan çıkış
const CapApp=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.App;
if(CapApp&&CapApp.addListener)CapApp.addListener('backButton',()=>{
  const md=document.querySelector('.modal');if(md){md.remove();return}
  if(L&&L.game){act({k:'__lobby'});return}
  if(me){leave();return}
  CapApp.exitApp&&CapApp.exitApp()});
function leave(){if(!LOCAL&&me&&!confirm('Odadan çıkılsın mı? Oyun biter.'))return;location.href=location.pathname}
N.onStatus(()=>render());

// ---------- ekranlar ----------
let screen='home',err='',busy=false;
const qsCode=new URLSearchParams(location.search).get('oda');
function shareURL(){const u=new URL(IN_APP?PUBLIC_URL:location.href);u.search='';u.hash='';u.searchParams.set('oda',N.net.code);if(N.net.mode==='yerel')u.searchParams.set('yerel','1');return u.toString()}

function render(){
  if(screen==='home')return home();
  processEvents();
  if(LOCAL)return L.game?game():lobby();
  if(!N.net.connected&&!L?.names?.g&&me==='h')return waiting();
  if(me==='g'&&!L)return connecting();
  if(L&&L.game)return game();
  return lobby();
}
let lastScreen='';
function shell(inner,{key=''}={}){
  const conn=N.net.connected;
  const who=LOCAL?`<div class="who"><span class="dot on"></span>Tek telefon · ${esc(name('h'))} & ${esc(name('g'))}</div>`:
    me?`<div class="who"><span class="dot ${conn?'on':''}"></span>${conn?`${esc(name('h'))} & ${esc(name('g'))}`:'bağlantı yok'}<span class="code">Oda ${esc(N.net.code)}</span></div>`:'';
  const k=key||screen;const enter=k!==lastScreen;lastScreen=k;
  app.innerHTML=`<header class="top"><a class="logo" href="./" aria-label="Ana sayfa"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 27s-11-6.6-11-14a6 6 0 0 1 11-3.3A6 6 0 0 1 27 13c0 7.4-11 14-11 14z"/></svg><span>Aşgım</span></a>${who}</header>
   ${me&&!LOCAL&&!conn&&L&&L.names.g?`<div class="banner">Bağlantı koptu. ${me==='g'?'<button class="btn sm" id="rejoin">Yeniden bağlan</button>':'Partnerin aynı kodla tekrar katılabilir.'}</div>`:''}
   <main class="wrap ${enter?'enter':''}">${inner}</main><footer class="foot">Aşgım · Yapımcı: <b>Semih Can Durnaz</b> · <a href="gizlilik.html">Gizlilik</a></footer>`;
  const rj=$('#rejoin');if(rj)rj.onclick=()=>N.rejoin();
}
function levelCard(){const st=stats(),lv=level(st.pts);
  return `<div class="lvcard"><div class="lv-top"><span class="lv-badge">${lv.i+1}</span><div><b>${esc(lv.ad)}</b><small>${st.pts} puan${lv.next?` · sonraki seviyeye ${lv.need}`:' · en üst seviye'}</small></div><button class="btn sm" id="bdg">Rozetler ${st.badges.length}/${Object.keys(BADGES).length}</button></div><div class="meter"><i style="width:${Math.round(lv.p*100)}%"></i></div></div>`}
function badgesModal(){const st=stats();
  FX.modal(`<h2>Rozetlerin</h2><p class="muted sm">Bu telefonda kazandığın rozetler</p><div class="bgrid">${Object.entries(BADGES).map(([id,b])=>`<div class="bdg ${st.badges.includes(id)?'got':''}"><span>${b.i}</span><b>${esc(b.ad)}</b><small>${esc(b.ac)}</small></div>`).join('')}</div>
    <h2 style="margin-top:16px">Seviyeler</h2><ol class="lvlist">${LEVELS.map(([p,n],i)=>`<li class="${level(st.pts).i>=i?'got':''}"><b>${esc(n)}</b><small>${p} puan</small></li>`).join('')}</ol>`)}
function home(){
  shell(`<section class="hero"><h1>İki kişi, iki telefon, tek oyun</h1><p class="lead">Sevgilinle, arkadaşınla ya da kardeşinle aynı anda, kendi telefonlarınızdan oynayın. Biriniz oda kurar, diğeri gelen linke dokunur. Üyelik yok.</p></section>
   <section class="card">
    <label class="lbl" for="nm">Adın</label><input id="nm" class="name-in" maxlength="20" autocomplete="given-name" placeholder="Partnerin seni bu adla görecek" value="${esc(myName())}">
    ${qsCode?`<p class="note">Sana <b>${esc(qsCode)}</b> kodlu bir oda daveti geldi.</p><button class="btn pri big" id="jq">Odaya katıl</button>`:''}
    <div class="two"><div><h2>Oda kur</h2><p class="muted">Kod oluşur, partnerine gönderirsin.</p><button class="btn ${qsCode?'':'pri'} big" id="mk" ${busy?'disabled':''}>Oda oluştur</button></div>
     <div><h2>Odaya katıl</h2><form id="jf" class="row"><label class="vh" for="cd">Oda kodu</label><input id="cd" maxlength="5" placeholder="KOD" autocomplete="off" style="text-transform:uppercase;letter-spacing:.2em"><button class="btn" ${busy?'disabled':''}>Katıl</button></form></div></div>
    ${err?`<p class="err" role="alert">${esc(err)}</p>`:''}
   </section>
   <section class="card local">
    <h2>Tek telefonda oyna</h2><p class="muted">Yan yanaysanız internet ve ikinci telefon gerekmez. Telefonu sırayla elden ele verin; gizli seçimlerde ekran perdelenir.</p>
    <form id="lf" class="row"><label class="vh" for="n2">İkinci oyuncunun adı</label><input id="n2" maxlength="20" placeholder="İkinci oyuncunun adı" value="${esc(store.get('name2',''))}"><button class="btn pri">Başla</button></form>
   </section>
   ${stats().pts||stats().badges.length?levelCard():''}
   <section class="games-pre">${GROUPS.map(([t,ids])=>`<div><h3>${t}</h3><ul>${ids.map(id=>`<li>${esc(G(id).name)}</li>`).join('')}</ul></div>`).join('')}</section>`);
  const need=()=>{const n=cleanName($('#nm').value);if(!n){err='Önce adını yaz.';home();$('#nm').focus();return false}store.set('name',n);return true};
  $('#mk').onclick=async()=>{if(!need())return;busy=true;err='';me='h';hostInit();
    for(let i=0;i<4;i++){try{await N.host(N.newCode());break}catch(e){if(e.kod!=='dolu'){fail(e);return}}}
    busy=false;screen='room';render()};
  const join=async code=>{if(!need())return;code=String(code||'').trim().toUpperCase();if(code.length<4){err='Kodu kontrol et.';return home()}
    busy=true;err='';me='g';L=null;screen='room';render();try{await N.join(code)}catch(e){fail(e)}busy=false;render()};
  $('#jf').onsubmit=e=>{e.preventDefault();join($('#cd').value)};
  $('#lf').onsubmit=e=>{e.preventDefault();if(!need())return;const n2=cleanName($('#n2').value);if(!n2){err='İkinci oyuncunun adını yaz.';home();$('#n2').focus();return}
    store.set('name2',n2);LOCAL=true;me='h';hostInit(n2);seenEv=-1;screen='room';render()};
  const bd=$('#bdg');if(bd)bd.onclick=badgesModal;
  const jq=$('#jq');if(jq)jq.onclick=()=>join(qsCode);
}
function fail(e){busy=false;me=null;L=null;screen='home';err=e.kod==='lib'?'Bağlantı bileşeni yüklenemedi. Sayfayı yenile; sorun sürerse farklı bir tarayıcı dene.':e.kod==='yok'?'Bu kodla açık bir oda bulunamadı. Kodu kontrol et; oda sahibinin sayfası açık olmalı.':e.kod==='ag'?'Bağlantı sunucusuna ulaşılamadı. İnternetini kontrol edip tekrar dene.':'Bağlantı kurulamadı, tekrar dene.';render()}
function waiting(){const url=shareURL(),msg=`Aşgım, oyun oynayalım mı? Oda kodu: ${N.net.code}\n${url}`;
  shell(`<section class="card center-t"><p class="muted">Oda kodun</p><div class="bigcode">${esc(N.net.code)}</div>
    <p>Bu kodu ya da linki partnerine gönder. Uygulaması yoksa link tarayıcıda açılır. O katıldığında oyunlar açılacak.</p>
    <div class="share"><a class="btn pri wa" href="https://wa.me/?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">WhatsApp ile gönder</a><button class="btn ig" id="ig">Instagram'dan gönder</button>${navigator.share?'<button class="btn" id="sh">Paylaş…</button>':''}<button class="btn" id="cp">Linki kopyala</button></div><p class="muted sm" id="shNote"></p>
    <p class="link-t">${esc(url)}</p><p class="muted sm">${N.net.mode==='yerel'?'Yerel test modu: aynı tarayıcıda ikinci bir sekmede açın.':'Bu sayfayı açık tut; kapatırsan oda kapanır.'}</p><div class="pulse" aria-hidden="true"></div><p class="muted">Partnerin bekleniyor…</p></section>`);
  const copy=async t=>{try{await navigator.clipboard.writeText(t);return true}catch(e){return false}};
  $('#cp').onclick=async()=>{$('#cp').textContent=await copy(url)?'Kopyalandı':'Kopyalanamadı, linki elle seç'};
  $('#ig').onclick=async()=>{const ok=await copy(msg);$('#shNote').textContent=ok?'Mesaj kopyalandı. Instagram açılınca partnerinle sohbetinize yapıştırıp gönder.':'Kopyalanamadı; aşağıdaki linki elle kopyalayıp Instagram\'dan gönder.';
    setTimeout(()=>{location.href='https://www.instagram.com/direct/inbox/'},ok?700:1800)};
  const sh=$('#sh');if(sh)sh.onclick=async()=>{try{await navigator.share({title:'Aşgım',text:msg.split('\n')[0],url})}catch(e){}};
}
function connecting(){shell(`<section class="card center-t"><div class="pulse" aria-hidden="true"></div><p>Odaya bağlanılıyor…</p><p class="muted sm">Oda kodu ${esc(N.net.code)}</p></section>`)}
function lobby(){
  const meL=LOCAL?'h':me,oL=meL==='h'?'g':'h';
  shell(`<section class="lobby-h"><div class="pair"><span class="av ah">${esc(name('h').slice(0,1).toLocaleUpperCase('tr-TR'))}</span><span class="av ag">${esc((name('g')||'?').slice(0,1).toLocaleUpperCase('tr-TR'))}</span></div>
     <div><h1>${esc(name('h'))} & ${esc(name('g')||'…')}</h1><p class="muted">${LOCAL?'Bir oyun seçin; telefonu sırayla elden ele verin.':'Bir oyun seçin; ikinizin ekranında da açılır.'}</p></div>
     <div class="tot"><div><b class="cnt" data-v="${L.score[meL]}">${L.score[meL]}</b><span>${LOCAL?esc(name(meL)):'sen'}</span></div><div><b class="cnt" data-v="${L.score[oL]}">${L.score[oL]}</b><span>${esc(name(oL))}</span></div></div></section>
   <div class="lobby-act"><button class="btn sm" id="board">Puan tablosu</button><button class="btn sm" id="bdg">Rozetler ${stats().badges.length}/${Object.keys(BADGES).length}</button><button class="btn sm" id="leave">${LOCAL?'Bitir':'Odadan çık'}</button></div>
   ${GROUPS.map(([t,ids])=>`<h2 class="grp">${t}</h2><div class="glist">${ids.map((id,i)=>{const g=G(id),tl=L.tally[id];return `<button class="gcard g-${id}" data-g="${id}" style="--i:${i}"><span class="gi" aria-hidden="true">${GICON[id]}</span><b>${esc(g.name)}</b><small>${esc(g.desc)}</small>${tl?`<em>${tl[meL]} – ${tl[oL]}</em>`:''}</button>`}).join('')}</div>`).join('')}`,{key:'lobby'});
  app.querySelectorAll('.gcard').forEach(b=>b.onclick=()=>act({k:'__pick',id:b.dataset.g}));
  $('#board').onclick=scoreboard;$('#bdg').onclick=badgesModal;$('#leave').onclick=leave;
  FX.countUp(app);
}
function scoreboard(){const meL=LOCAL?'h':me,oL=meL==='h'?'g':'h',a=name(meL),b=name(oL);
  const rows=GAMES.map(g=>{const t=L.tally[g.id];return t?`<tr><td>${esc(g.name)}</td><td class="c${meL}">${t[meL]}</td><td class="c${oL}">${t[oL]}</td></tr>`:''}).join('');
  const lead=L.score[meL]===L.score[oL]?'Başa baş gidiyorsunuz!':(L.score[meL]>L.score[oL]?(LOCAL?esc(a):'Sen'):esc(b))+' önde, '+Math.abs(L.score[meL]-L.score[oL])+' puan farkla';
  FX.modal(`<h2>Puan tablosu</h2><p class="muted">${lead}</p>
   <table class="board"><thead><tr><th>Oyun</th><th>${LOCAL?esc(a):'Sen'}</th><th>${esc(b)}</th></tr></thead><tbody>${rows||'<tr><td colspan="3" class="muted">Henüz puan yok, bir oyun seçin!</td></tr>'}</tbody>
   <tfoot><tr><td>Toplam</td><td class="c${meL}">${L.score[meL]}</td><td class="c${oL}">${L.score[oL]}</td></tr><tr><td>Galibiyet</td><td>${L.wins[meL]}</td><td>${L.wins[oL]}</td></tr></tfoot></table>
   <h3 style="margin-top:14px">Bu oturumun rozetleri</h3><p>${[meL,oL].map(w=>`${esc(name(w))}: ${L.badges[w].length?L.badges[w].map(id=>BADGES[id].i+' '+esc(BADGES[id].ad)).join(', '):'henüz yok'}`).join('<br>')}</p>
   <h3 style="margin-top:14px">Puanlar nasıl kazanılır?</h3><ul class="rulelist"><li>XOX ve Dört Bağlantı: galibiyet 3, hızlı galibiyet +1, beraberlik 1</li><li>Taş Kağıt Makas: kazanılan her el 1, maç 3, 3-0 ise +1</li><li>Çiz & Tahmin: hıza göre 5-2 puan; orta kelime ×1.5, zor ×2; çizen yarısını alır</li><li>Kelime Zinciri: her kelime 1 (7+ harf 2), rakibin süresi dolarsa 3</li><li>Beni Ne Kadar Tanıyorsun: doğru 2, seri bonusu +1/+2, %80 tanıma +5</li><li>Hangisini Seçerdin: aynı seçim ikinize 1, uyum serisi +1</li><li>Üst üste 3 galibiyet: +2</li></ul>`)}
let lastGame=null;
let handoff=null;
function game(){
  const g=G(L.game);
  // tek telefon: sıradaki oyuncuya geç; gizli seçimlerde önce perde
  if(LOCAL&&g.seat){const s=g.seat(L.gs);if(s&&s!==me){if(g.secret&&g.secret(L.gs)){if(handoff!==s){handoff=s}}else{me=s;handoff=null}}else handoff=null}
  const meL=LOCAL?'h':me,oL=meL==='h'?'g':'h',tl=L.tally[g.id]||{h:0,g:0},o=me==='h'?'g':'h';
  let root=$('#gameRoot');
  if(lastGame!==g.id||!root){celebReady=lastGame===g.id&&!!root;if(root)clearInterval(root._tm);lastGame=g.id;
    shell(`<section class="game-h"><button class="btn sm" id="back">← Oyunlar</button><h1>${esc(g.name)}</h1><div class="gscore"><span>${LOCAL?esc(name(meL)):'Sen'} <b id="sMe" class="c${meL}">${tl[meL]}</b></span><span><b id="sO" class="c${oL}">${tl[oL]}</b> ${esc(name(oL))}</span></div></section><section class="card game" id="gameRoot"></section>`,{key:'game:'+g.id});
    root=$('#gameRoot');$('#back').onclick=()=>act({k:'__lobby'})}
  else{FX.setNum($('#sMe'),tl[meL]);FX.setNum($('#sO'),tl[oL])}
  if(handoff){clearInterval(root._tm);root.dataset.round='';root._q=null;
    root.innerHTML=`<div class="handoff"><div class="ho-av c${handoff}">${esc(name(handoff).slice(0,1).toLocaleUpperCase('tr-TR'))}</div><h2>Sıra ${esc(name(handoff))}'de</h2><p class="muted">Telefonu ${esc(name(handoff))}'e ver. Seçimler gizli, bakmak yok!</p><button class="btn pri big" id="ready">Hazırım, ben ${esc(name(handoff))}</button></div>`;
    $('#ready').onclick=()=>{me=handoff;handoff=null;render()};return}
  g.view(root,L.gs,{me,other:o,name,act,send:N.send,now,local:LOCAL});
  const big=root.querySelector('.turn.big');const txt=big&&big.textContent.includes('aşgım')?big.textContent:'';
  const key=txt?g.id+'|'+JSON.stringify(L.tally[g.id]||{})+'|'+(L.gs.total||0)+'|'+(L.gs.round||0)+'|'+txt:'';
  if(key&&key!==lastCeleb&&celebReady)celebrate(txt);lastCeleb=key||lastCeleb;celebReady=true;
}
let lastCeleb='',celebReady=false;
function celebrate(txt){document.querySelector('.celeb')?.remove();const d=document.createElement('div');d.className='celeb';d.setAttribute('role','status');
  d.innerHTML=`<div class="celeb-in"><b>Helal aşgım!</b><span>${esc(txt.replace(/\s*Helal aşgım!?/i,'').replace(/,?\s*helal aşgım!?/i,'').trim())}</span></div>`;
  d.onclick=()=>d.remove();document.body.appendChild(d);FX.confetti();setTimeout(()=>d.remove(),2600)}
const GICON={xox:'<svg viewBox="0 0 40 40"><path d="M8 8l10 10M18 8L8 18"/><circle cx="28" cy="28" r="6"/><path d="M4 22h32M22 4v32" opacity=".35"/></svg>',
 c4:'<svg viewBox="0 0 40 40"><circle cx="10" cy="30" r="5"/><circle cx="20" cy="30" r="5"/><circle cx="20" cy="20" r="5"/><circle cx="30" cy="30" r="5"/></svg>',
 rps:'<svg viewBox="0 0 40 40"><circle cx="13" cy="27" r="6"/><circle cx="27" cy="27" r="6"/><path d="M16 22L30 6M24 22L10 6"/></svg>',
 draw:'<svg viewBox="0 0 40 40"><path d="M8 32l4-1 18-18-3-3-18 18z"/><path d="M6 36c8-4 16 2 28-4"/></svg>',
 chain:'<svg viewBox="0 0 40 40"><rect x="5" y="14" width="16" height="12" rx="6"/><rect x="19" y="14" width="16" height="12" rx="6"/></svg>',
 about:'<svg viewBox="0 0 40 40"><path d="M20 33s-12-7-12-15a6.5 6.5 0 0 1 12-3.5A6.5 6.5 0 0 1 32 18c0 8-12 15-12 15z"/><path d="M18 17a2.5 2.5 0 1 1 3 2.4c-1 .4-1 1-1 2"/></svg>',
 wyr:'<svg viewBox="0 0 40 40"><path d="M20 34V20M20 20L8 8M20 20L32 8M8 8v6M8 8h6M32 8v6M32 8h-6"/></svg>'};

render();
