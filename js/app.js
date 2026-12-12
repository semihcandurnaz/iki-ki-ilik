// Aşgım – giriş, arkadaşlar, oda, lobi ve oyun akışı. Oda sahibi (host) oyun durumunun tek sahibidir.
import { store } from './store.js';
import * as N from './net.js';
import * as F from './friends.js';
import { GAMES, GROUPS, BADGES, RULES } from './games.js';
import { ART, HOWTO, LOGO } from './art.js';
import * as FX from './fx.js';
import { loc, dat } from './tr.js';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = s => document.querySelector(s);
const app = $('#app');
const G = id => GAMES.find(g => g.id === id);
const initial = s => esc(String(s || '?').trim().slice(0, 1).toLocaleUpperCase('tr-TR') || '?');

let me = null;                         // 'h' (oda sahibi) | 'g' (katılan); tek telefonda sıradaki oyuncu
let LOCAL = false;                     // tek telefonda iki kişi (internet gerekmez)
let L = null;                          // ortak durum: {names, game, gs, score, tally, ver, ...}
let offset = 0;                        // host saati - yerel saat
// Uygulama (Android/iOS) içinde sayfa https://localhost'tan açılır; davet linki herkesin açabileceği web adresine gitmeli.
const PUBLIC_URL = 'https://semihcandurnaz.github.io/iki-ki-ilik/';
const IN_APP = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const cleanName = n => String(n || '').replace(/\s+/g, ' ').trim().slice(0, 20);
const myName = () => cleanName(store.get('name', ''));
const name = w => (L && L.names[w]) || (w === me ? myName() || 'Sen' : 'Partnerin');
const now = () => Date.now() + (me === 'g' && !LOCAL ? offset : 0);
const isHost = () => me === 'h' || LOCAL;

// ---------- kalıcı istatistik: puan, seviye, rozet (bu cihaz) ----------
const LEVELS = [[0, 'Yeni tanışan'], [10, 'Göz göze'], [30, 'İlk buluşma'], [60, 'Flört'], [110, 'Sevgili'], [180, 'Can yoldaşı'], [280, 'Kader ortağı'], [420, 'Ruh eşi'], [600, 'Efsane çift'], [850, 'Aşgım ötesi']];
const stats = () => store.get('stats', { pts: 0, wins: 0, badges: [] });
const saveStats = st => store.set('stats', st);
function level(pts) { let i = 0; while (i < LEVELS.length - 1 && pts >= LEVELS[i + 1][0]) i++; const cur = LEVELS[i][0], nx = LEVELS[i + 1]?.[0]; return { i, ad: LEVELS[i][1], next: nx, need: nx ? nx - pts : 0, p: nx ? (pts - cur) / (nx - cur) : 1 }; }
let seenEv = -1;
// oda sahibinden gelen olayları (puan, galibiyet, rozet, kutlama) işle: animasyon + kalıcı kayıt
function processEvents() {
  if (!L || !L.ev) return;
  if (seenEv < 0 || L.evn < seenEv) { seenEv = L.evn; return; }
  const fresh = L.ev.filter(e => e.id > seenEv); seenEv = L.evn; if (!fresh.length) return;
  const owner = LOCAL ? 'h' : me, st = stats(); let changed = false; const lv0 = level(st.pts).i;
  let k = 0;
  fresh.forEach(e => {
    if (e.t === 'pts') { FX.pointPop(e.n, e.label, e.w, LOCAL || e.w !== me ? name(e.w) : '', k++); if (e.w === owner) { st.pts = Math.max(0, st.pts + e.n); changed = true; } }
    else if (e.t === 'win') {
      if (e.w === owner) { st.wins++; changed = true; }
      setTimeout(() => FX.celebrate(LOCAL ? { kind: 'win', title: `${name(e.w)} kazandı!`, sub: 'Tebrikler!', who: e.w } : e.w === me ? { kind: 'win', title: 'Kazandın!', sub: 'Helal olsun!', who: e.w } : { kind: 'lose', title: `${name(e.w)} kazandı`, sub: 'Rövanş zamanı!', who: e.w }), 250);
    }
    else if (e.t === 'draw') setTimeout(() => FX.celebrate({ kind: 'draw', title: 'Berabere!', sub: 'Bir tur daha?' }), 250);
    else if (e.t === 'cheer') FX.burst(e.w);
    else if (e.t === 'badge') {
      const b = BADGES[e.b]; if (!b) return;
      if (e.w === owner && !st.badges.includes(e.b)) { st.badges.push(e.b); changed = true; FX.toast(`${b.i} Yeni rozet: <b>${esc(b.ad)}</b>`, b.ac); }
      else if (LOCAL && e.w !== owner) FX.toast(`${b.i} ${esc(name(e.w))}: <b>${esc(b.ad)}</b>`, b.ac);
    }
  });
  for (const [id, lim] of [['yuz', 100], ['bin', 500]]) if (st.pts >= lim && !st.badges.includes(id)) { st.badges.push(id); const b = BADGES[id]; FX.toast(`${b.i} Yeni rozet: <b>${esc(b.ad)}</b>`, b.ac); changed = true; }
  const lv1 = level(st.pts); if (lv1.i > lv0) FX.toast(`Seviye atladın: <b>${esc(lv1.ad)}</b>`, 'Toplam ' + st.pts + ' puan');
  if (changed) saveStats(st);
}

// ---------- host tarafı ----------
function hostInit(g2 = '') { L = { names: { h: myName() || 'Ben', g: g2 }, fc: { h: F.myCode, g: '' }, local: LOCAL, game: null, gs: null, pickN: 0, score: { h: 0, g: 0 }, tally: {}, ver: 0, ev: [], evn: 0, badges: { h: [], g: [] }, wst: { h: 0, g: 0 }, wins: { h: 0, g: 0 } }; }
const pushEv = e => { e.id = ++L.evn; L.ev.push(e); if (L.ev.length > 40) L.ev.splice(0, L.ev.length - 40); };
const badge = (w, id) => { if (!BADGES[id] || L.badges[w].includes(id)) return; L.badges[w].push(id); pushEv({ t: 'badge', w, b: id }); };
const ctx = () => ({
  award: (w, n, label = '') => { if (!n) return; L.score[w] = Math.max(0, L.score[w] + n); const t = L.tally[L.game] || (L.tally[L.game] = { h: 0, g: 0 }); t[w] = Math.max(0, t[w] + n); pushEv({ t: 'pts', w, n, label }); },
  win: w => { const o = w === 'h' ? 'g' : 'h'; L.wins[w]++; L.wst[w]++; L.wst[o] = 0; pushEv({ t: 'win', w, g: L.game }); badge(w, 'ilk'); if (L.wst[w] === 3) badge(w, 'seri3'); },
  draw: () => { L.wst.h = 0; L.wst.g = 0; pushEv({ t: 'draw' }); },
  cheer: (w, text) => pushEv({ t: 'cheer', w, text }),
  badge, names: { h: name('h'), g: name('g') }, now: () => Date.now()
});
function dispatch(a, who) {
  if (a.k === '__pick') { const g = G(a.id); if (!g) return; L.game = g.id; L.gs = g.init(); L.pickN++; }
  else if (a.k === '__lobby') { L.game = null; L.gs = null; }
  else if (L.game) { const g = G(L.game); L.gs = g.reduce(L.gs, a, who, ctx()); }
  L.ver++; broadcast(); render();
}
function broadcast() { if (!LOCAL) { N.send('sync', { L, hostNow: Date.now() }); saveSess(); } }
// ---------- oturum kurtarma: sayfa yenilenir, tarayıcı sekmeyi kapatır ya da telefon uygulamayı arka planda öldürürse
// aynı odaya kendiliğinden geri dönülür (oda sahibi oyun durumunu da geri yükler) ----------
const SESS_MAX = 3 * 60 * 60 * 1000;   // 3 saat içinde dönülürse oyun kaldığı yerden sürer
let sessT = 0, leaving = false;
function saveSess(force) {
  if (LOCAL || !me || !N.net.code) return;
  const t = Date.now(); if (!force && t - sessT < 800) { clearTimeout(saveSess._t); saveSess._t = setTimeout(() => saveSess(true), 900); return; }
  sessT = t; store.set('oturum', { me, code: N.net.code, t, L: me === 'h' ? L : null });
}
function endSess(nav = true) { leaving = nav; store.set('oturum', null); }
setInterval(() => { if (!isHost() || !L || !L.game) return; const g = G(L.game); if (g.tick && g.tick(L.gs, Date.now())) dispatch({ k: 'tick' }, 'h'); }, 400);

// ---------- eylem ----------
function act(a) { if (LOCAL) { const as = a.as === 'h' || a.as === 'g' ? a.as : me; if ('as' in a) { a = { ...a }; delete a.as; } dispatch(a, as); return; } else if (me === 'h') dispatch(a, 'h'); else N.send('act', { a }, { queue: true }); }

// ---------- mesajlar ----------
N.on('hello', m => {
  if (me !== 'h') return;
  L.names.g = cleanName(m.name) || 'Partnerin'; L.fc.g = F.parseCode(m.fc || '');
  if (L.fc.g) befriend(L.fc.g, L.names.g);
  L.ver++; broadcast(); render();
});
N.on('act', m => { if (me === 'h' && m.a) dispatch(m.a, 'g'); });
N.on('sync', m => {
  if (me !== 'g' || LOCAL) return;
  if (L && m.L.ver < L.ver && m.L.ver !== 0) return;
  offset = m.hostNow - Date.now(); const first = !L; L = m.L; saveSess();
  if (first && L.fc && L.fc.h) befriend(L.fc.h, L.names.h);
  render();
});
N.on('rename', m => { if (me === 'h') { L.names.g = cleanName(m.name); L.ver++; broadcast(); render(); } });
N.on('ink', m => { const root = $('#gameRoot'); if (root && L && L.game) { const g = G(L.game); g.onMsg && g.onMsg(root, m, L.gs); } });
N.on('__connected', () => { if (me === 'g') N.send('hello', { name: myName() || 'Partnerin', fc: F.myCode }); else broadcast(); if (screen === 'room') render(); netBar(); });
N.on('__disconnected', () => { netBar(); });
N.on('__end', () => { if (LOCAL || !me) return; endSess(false); N.leave(); me = null; L = null; screen = 'home'; busy = false; err = 'Partnerin odadan çıktı. Yeni bir oda kurabilir ya da arkadaşını tekrar davet edebilirsin.'; render(); });
N.on('__full', () => { endSess(false); N.leave(); me = null; L = null; screen = 'home'; err = 'Bu odada zaten iki kişi var.'; render(); });
N.onStatus(() => { netBar(); const d = document.querySelector('.top .who .dot'); if (d && !LOCAL) d.classList.toggle('on', !!N.net.connected); });
// birlikte oynanan kişiyi arkadaşlara ekle (ilk seferde haber ver)
function befriend(code, nm) { const r = F.add(code, nm, true); if (r === true) FX.toast(`💞 <b>${esc(nm)}</b> arkadaşlarına eklendi`, 'Bir dahaki sefere tek dokunuşla davet edebilirsin.'); }

// Android geri tuşu ve uygulamanın öne gelmesi
const CapApp = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
if (CapApp && CapApp.addListener) {
  CapApp.addListener('backButton', () => {
    const md = document.querySelector('.modal'); if (md) { md.remove(); return; }
    if (L && L.game) { act({ k: '__lobby' }); return; }
    if (me) { leave(); return; }
    CapApp.exitApp && CapApp.exitApp();
  });
  CapApp.addListener('appStateChange', s => { if (s && s.isActive) { N.wake(); } });
}
function leave() {
  const go = () => { endSess(); N.leave(); location.href = homeURL(); };
  if (LOCAL || !me) return go();
  FX.confirm('Odadan çıkılsın mı?', 'Oyun biter; partnerin de ana sayfaya döner.', 'Çık', go);
}

// ---------- bağlantı çubuğu (oyunu yeniden çizmeden üstte gösterilir) ----------
let barT = null;
function netBar() {
  const el = $('#netbar') || (() => { const d = document.createElement('div'); d.id = 'netbar'; d.setAttribute('role', 'status'); document.body.appendChild(d); return d; })();
  clearTimeout(barT);
  const st = N.net.state;
  if (LOCAL || !me || st === 'bagli' || (st === 'bekliyor' && !(L && L.names.g))) { el.className = ''; el.innerHTML = ''; return; }
  const since = N.net.downSince || Date.now(), long = Date.now() - since > 20000;
  // kısa kesintileri hiç göstermeden toparla
  if (Date.now() - since < 2500) { barT = setTimeout(netBar, 2600 - (Date.now() - since)); return; }
  el.className = 'show' + (long ? ' long' : '');
  if (me === 'g') el.innerHTML = `<span class="spin" aria-hidden="true"></span><span>${long ? 'Bağlantı kurulamıyor. İnternetini kontrol et.' : 'Bağlantı tazeleniyor…'}</span>${long ? '<button class="btn sm" id="nbRetry">Tekrar dene</button><button class="btn sm" id="nbHome">Ana sayfa</button>' : ''}`;
  else el.innerHTML = `<span class="spin" aria-hidden="true"></span><span>${esc(name('g'))} bağlantısı koptu, geri dönmesi bekleniyor…</span>${long ? '<button class="btn sm" id="nbHome">Odayı kapat</button>' : ''}`;
  const r = $('#nbRetry'); if (r) r.onclick = () => { N.wake(); FX.toast('Yeniden bağlanılıyor…'); };
  const h = $('#nbHome'); if (h) h.onclick = () => { endSess(); N.leave(); location.href = homeURL(); };
  barT = setTimeout(netBar, long ? 5000 : 3000);
}

// ---------- ekranlar ----------
let screen = 'home', err = '', busy = false, inviting = null;
let qsCode = new URLSearchParams(location.search).get('oda');
// ana sayfa adresi (test modunun parametreleri korunur)
function homeURL() { const q = new URLSearchParams(location.search), o = new URLSearchParams(); for (const k of ['yerel', 'kim']) if (q.has(k)) o.set(k, q.get(k)); const t = o.toString(); return location.pathname + (t ? '?' + t : ''); }
function shareURL() { const u = new URL(IN_APP ? PUBLIC_URL : location.href); u.search = ''; u.hash = ''; u.searchParams.set('oda', N.net.code); if (N.net.mode === 'yerel') u.searchParams.set('yerel', '1'); return u.toString(); }

function render() {
  if (screen === 'home') return home();
  processEvents();
  if (LOCAL) return L.game ? game() : lobby();
  if (me === 'h' && !(L && L.names.g)) return waiting();
  if (me === 'g' && !L) return connecting();
  if (L && L.game) return game();
  return lobby();
}
let lastScreen = '';
function shell(inner, { key = '' } = {}) {
  const k = key || screen; const enter = k !== lastScreen; lastScreen = k;
  const who = LOCAL ? `<div class="who"><span class="dot on"></span><span class="nm">${esc(name('h'))} & ${esc(name('g'))}</span><span class="code">Tek telefon</span></div>`
    : me ? `<div class="who"><span class="dot ${N.net.connected ? 'on' : ''}"></span><span class="nm">${L && L.names.g ? `${esc(name('h'))} & ${esc(name('g'))}` : me === 'g' ? 'Bağlanıyor' : 'Oda açık'}</span><span class="code">Oda ${esc(N.net.code)}</span></div>` : '';
  app.innerHTML = `<header class="top"><a class="logo" href="${homeURL()}" aria-label="Ana sayfa">${LOGO}<span>Aşgım</span></a><div class="top-r">${who}<button class="tema-b" id="temaB" aria-label="Tema: ${TEMA_AD[temaPick()]} (değiştir)" title="Tema: ${TEMA_AD[temaPick()]}">${TEMA_IC[temaPick()]}</button></div></header>
   <main class="wrap ${enter ? 'enter' : ''}">${inner}</main><footer class="foot">Aşgım · Yapımcı: <b>Semih Can Durnaz</b> · <a href="gizlilik.html" id="privL">Gizlilik</a></footer>`;
  if (me) { const lg = app.querySelector('.logo'); lg.onclick = e => { e.preventDefault(); leave(); }; }
  const pl = app.querySelector('#privL'); if (pl) pl.onclick = e => { e.preventDefault(); privacyModal(); };
  const tb = app.querySelector('#temaB'); if (tb) tb.onclick = () => {
    const nx = { oto: 'koyu', koyu: 'acik', acik: 'oto' }[temaPick()];
    try { localStorage.setItem('asgim-tema', nx); } catch (e) {}
    applyTema(); tb.textContent = TEMA_IC[nx]; tb.title = 'Tema: ' + TEMA_AD[nx]; tb.setAttribute('aria-label', 'Tema: ' + TEMA_AD[nx] + ' (değiştir)');
    try { FX.toast && FX.toast('Tema: ' + TEMA_AD[nx]); } catch (e) {}
  };
}
// ----- oyun bitince sonuç kartı ve "Yeni tur / Yeniden oyna" düğmesi ekranın altında kalmasın -----
// Yeni bir sonuç belirince sayfa kendiliğinden, düğme görünecek kadar kaydırılır (zaten görünüyorsa kıpırdamaz).
let endSeen = null;
new MutationObserver(() => {
  const b = document.querySelector('[data-again]');
  if (!b) { endSeen = null; return; }
  if (endSeen && endSeen.isConnected) return;
  endSeen = b;
  setTimeout(() => {
    if (!b.isConnected) return;
    const over = b.getBoundingClientRect().bottom - (innerHeight - 16);
    if (over > 0) scrollBy({ top: over, behavior: 'smooth' });
  }, 350);
}).observe(document.body, { childList: true, subtree: true });

// ----- tema: otomatik (telefonun ayarı) / koyu / açık -----
const TEMA_AD = { oto: 'Otomatik', koyu: 'Karanlık', acik: 'Aydınlık' }, TEMA_IC = { oto: '🌓', koyu: '🌙', acik: '☀️' };
function temaPick() { try { return localStorage.getItem('asgim-tema') || 'oto'; } catch (e) { return 'oto'; } }
const darkMQ = matchMedia('(prefers-color-scheme: dark)');
function applyTema() {
  const t = temaPick(), dark = t === 'koyu' || (t === 'oto' && darkMQ.matches);
  document.documentElement.dataset.tema = dark ? 'koyu' : 'acik';
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = dark ? '#1a0f1f' : '#ec4899';
}
try { darkMQ.addEventListener('change', applyTema); } catch (e) {}
applyTema();
// Gizlilik metni sayfadan çıkmadan açılır (oyun ve bağlantı kopmaz)
let privHTML = '';
async function privacyModal() {
  if (!privHTML) {
    try { const t = await (await fetch('gizlilik.html', { cache: 'no-store' })).text(); const d = new DOMParser().parseFromString(t, 'text/html'); const mn = d.querySelector('main') || d.body; mn.querySelectorAll('a[href$="index.html"],a[href="./"],a[href="/"]').forEach(a => a.remove()); privHTML = mn.innerHTML; }
    catch (e) { privHTML = '<h2>Gizlilik</h2><p>Aşgım hiçbir kişisel veri toplamaz. Adın, puanların ve rozetlerin yalnızca senin cihazında saklanır; oyun verisi iki cihaz arasında doğrudan aktarılır.</p>'; }
  }
  FX.modal(`<div class="priv">${privHTML}</div>`);
}
function levelCard() {
  const st = stats(), lv = level(st.pts);
  return `<div class="lvcard"><div class="lv-top"><span class="lv-badge">${lv.i + 1}</span><div><b>${esc(lv.ad)}</b><small>${st.pts} puan${lv.next ? ` · sonraki seviyeye ${lv.need}` : ' · en üst seviye'}</small></div><button class="btn sm" id="bdg">Rozetler ${st.badges.length}/${Object.keys(BADGES).length}</button></div><div class="meter"><i style="width:${Math.round(lv.p * 100)}%"></i></div></div>`;
}
function badgesModal() {
  const st = stats();
  FX.modal(`<h2>Rozetlerin</h2><p class="muted sm">Bu telefonda kazandığın rozetler</p><div class="bgrid">${Object.entries(BADGES).map(([id, b]) => `<div class="bdg ${st.badges.includes(id) ? 'got' : ''}"><span>${b.i}</span><b>${esc(b.ad)}</b><small>${esc(b.ac)}</small></div>`).join('')}</div>
    <h2 style="margin-top:16px">Seviyeler</h2><ol class="lvlist">${LEVELS.map(([p, n], i) => `<li class="${level(st.pts).i >= i ? 'got' : ''}"><b>${esc(n)}</b><small>${p} puan</small></li>`).join('')}</ol>`);
}
function howto(id) {
  const g = G(id);
  FX.modal(`<div class="how"><div class="how-art art-${id}">${ART[id]}</div><h2>${esc(g.name)}</h2><p class="muted">${esc(g.desc)}</p>
    <ol class="steps">${HOWTO[id].map(s => `<li>${esc(s)}</li>`).join('')}</ol>
    <p class="howpts"><b>Puan:</b> ${esc((RULES.find(r => r[0].includes(g.name)) || ['', ''])[1])}</p></div>`);
}

// ----- ana sayfa -----
function friendRows() {
  const l = F.list();
  if (!l.length) return `<p class="muted sm">Henüz arkadaşın yok. Birlikte bir oyun oynadığınız kişi buraya kendiliğinden eklenir; ya da arkadaş kodunla ekleyebilirsin.</p>`;
  return `<ul class="flist">${l.map((f, i) => {
    const st = F.status[f.id] || '?';
    const nm = f.name || 'Arkadaş ' + F.fmt(f.id);
    return `<li class="fr" style="--i:${i}"><span class="av sm f${i % 2}">${initial(nm)}<i class="st st-${st}"></i></span><div class="fr-t"><b class="nm">${esc(nm)}</b><small>${st === 'on' ? 'Uygulamada, davet edebilirsin' : st === 'off' ? 'Şu an çevrimdışı' : 'Kontrol ediliyor…'}</small></div>
      <button class="btn sm ${st === 'on' ? 'pri' : ''}" data-inv="${f.id}" ${busy ? 'disabled' : ''}>${st === 'on' ? 'Oyna' : 'Davet et'}</button><button class="btn sm ghost" data-del="${f.id}" aria-label="${esc(nm)} adlı arkadaşı sil">×</button></li>`;
  }).join('')}</ul>`;
}
let homeTab = 'two';
function home() {
  const st = stats();
  shell(`<section class="hero"><div class="hero-logo" aria-hidden="true">${LOGO}</div><h1>İki kişi, iki telefon, tek oyun</h1><p class="lead">Sevgilinle, arkadaşınla ya da kardeşinle aynı anda, kendi telefonlarınızdan oynayın. Üyelik yok; arkadaşın bir kez eklenince tek dokunuşla davet edersin.</p></section>
   <section class="card">
    <label class="lbl" for="nm">Adın</label><input id="nm" class="name-in" maxlength="20" autocomplete="given-name" placeholder="Adını yaz" value="${esc(myName())}">
    ${qsCode ? `<p class="note">Sana <b>${esc(qsCode)}</b> kodlu bir oda daveti geldi.</p>${window.__appLink ? `<a class="btn pri big" href="${esc(window.__appLink)}">Uygulamada aç</a><button class="btn big" id="jq">Tarayıcıda katıl</button>` : '<button class="btn pri big" id="jq">Odaya katıl</button>'}` : ''}
    ${err ? `<p class="err" role="alert">${esc(err)}</p>` : ''}
   </section>
   <section class="card play">
    <div class="tabs" role="tablist"><button role="tab" class="${homeTab === 'two' ? 'on' : ''}" data-tab="two">📱📱 İki telefon</button><button role="tab" class="${homeTab === 'one' ? 'on' : ''}" data-tab="one">📱 Tek telefon</button></div>
    <div class="tabp" data-p="two" ${homeTab === 'two' ? '' : 'hidden'}>
     <button class="btn ${qsCode ? '' : 'pri'} big mk" id="mk" ${busy ? 'disabled' : ''}><span>✨</span> Oda oluştur</button>
     <p class="muted sm center-t">Kod oluşur, linki partnerine gönderirsin.</p>
     <div class="or"><span>ya da koda katıl</span></div>
     <form id="jf" class="row"><label class="vh" for="cd">Oda kodu</label><input id="cd" maxlength="5" placeholder="KOD" autocomplete="off" autocapitalize="characters" class="codein"><button class="btn" ${busy ? 'disabled' : ''}>Katıl</button></form>
    </div>
    <div class="tabp" data-p="one" ${homeTab === 'one' ? '' : 'hidden'}>
     <p class="muted sm">Yan yanaysanız internet ve ikinci telefon gerekmez. Gizli seçimlerde ekran perdelenir, telefonu sırayla verirsiniz.</p>
     <form id="lf" class="row"><label class="vh" for="n2">İkinci oyuncunun adı</label><input id="n2" maxlength="20" placeholder="İkinci oyuncunun adı" value="${esc(store.get('name2', ''))}"><button class="btn pri">Başla</button></form>
    </div>
   </section>
   ${`<section class="card friends"><div class="card-h"><h2>Arkadaşların</h2><button class="btn sm" id="addF">+ Arkadaş ekle</button></div><div id="fRows">${friendRows()}</div></section>`}
   ${st.pts || st.badges.length ? levelCard() : ''}
   <h2 class="grp">Oyunlar</h2><p class="muted sm">Nasıl oynandığını görmek için bir oyuna dokun.</p>
   <section class="gprev">${GAMES.map((g, i) => `<button class="gp art-${g.id}" data-how="${g.id}" style="--i:${i}"><span class="gp-art">${ART[g.id]}</span><b>${esc(g.name)}</b></button>`).join('')}</section>`, { key: 'home' });
  const need = () => { const n = cleanName($('#nm').value); if (!n) { err = 'Önce adını yaz.'; home(); $('#nm').focus(); return false; } store.set('name', n); return true; };
  $('#nm').onchange = () => { const n = cleanName($('#nm').value); if (n) store.set('name', n); };
  $('#mk').onclick = () => { if (need()) createRoom(); };
  $('#jf').onsubmit = e => { e.preventDefault(); if (need()) joinRoom($('#cd').value); };
  $('#lf').onsubmit = e => {
    e.preventDefault(); if (!need()) return; const n2 = cleanName($('#n2').value);
    if (!n2) { err = 'İkinci oyuncunun adını yaz.'; home(); $('#n2').focus(); return; }
    store.set('name2', n2); LOCAL = true; me = 'h'; hostInit(n2); seenEv = -1; screen = 'room'; render();
  };
  const bd = $('#bdg'); if (bd) bd.onclick = badgesModal;
  const jq = $('#jq'); if (jq) jq.onclick = () => { if (need()) joinRoom(qsCode); };
  app.querySelectorAll('[data-how]').forEach(b => b.onclick = () => howto(b.dataset.how));
  $('#addF').onclick = addFriendModal;
  app.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { homeTab = b.dataset.tab; app.querySelectorAll('[data-tab]').forEach(x => x.classList.toggle('on', x === b)); app.querySelectorAll('.tabp').forEach(p => p.hidden = p.dataset.p !== homeTab); });
  wireFriends();
}
function wireFriends() {
  app.querySelectorAll('[data-inv]').forEach(b => b.onclick = () => {
    const n = cleanName($('#nm') && $('#nm').value); if (!n) { err = 'Önce adını yaz.'; home(); $('#nm').focus(); return; } store.set('name', n);
    const f = F.list().find(x => x.id === b.dataset.inv); if (f) inviteFriend(f);
  });
  app.querySelectorAll('[data-del]').forEach(b => b.onclick = () => {
    const f = F.list().find(x => x.id === b.dataset.del); if (!f) return;
    FX.confirm(`${f.name || 'Bu arkadaş'} silinsin mi?`, 'Listenden kaldırılır; istediğinde kodla yeniden ekleyebilirsin.', 'Sil', () => { F.remove(f.id); refreshFriends(); });
  });
}
function refreshFriends() { const r = $('#fRows'); if (r && screen === 'home') { r.innerHTML = friendRows(); wireFriends(); } }
function addFriendModal() {
  const code = F.fmt(F.myCode);
  const m = FX.modal(`<h2>Arkadaş ekle</h2><p class="muted">Arkadaşının kodunu yaz ya da kendi kodunu ona gönder. Kod bir kez eklenince her seferinde link göndermene gerek kalmaz.</p>
    <div class="mycode"><small>Senin arkadaş kodun</small><b>${esc(code)}</b><div class="row"><button class="btn sm" id="cpC">Kopyala</button>${navigator.share ? '<button class="btn sm" id="shC">Paylaş</button>' : ''}</div></div>
    <form id="afF" class="row"><label class="vh" for="afIn">Arkadaşının kodu</label><input id="afIn" maxlength="9" placeholder="Örn. ABCD-EFGH" autocomplete="off" autocapitalize="characters" class="codein"><button class="btn pri">Ekle</button></form><p class="err" id="afErr" role="alert"></p>`);
  const msg = `Aşgım'da beni arkadaş olarak ekle! Kodum: ${code}`;
  m.querySelector('#cpC').onclick = async e => { try { await navigator.clipboard.writeText(msg); e.target.textContent = 'Kopyalandı'; } catch (_) { e.target.textContent = 'Kopyalanamadı'; } };
  const sh = m.querySelector('#shC'); if (sh) sh.onclick = async () => { try { await navigator.share({ title: 'Aşgım', text: msg }); } catch (e) {} };
  m.querySelector('#afF').onsubmit = e => {
    e.preventDefault();
    const c = F.parseCode(m.querySelector('#afIn').value);
    const er = m.querySelector('#afErr');
    if (c.length !== 8) { er.textContent = 'Kod 8 karakter olmalı (ör. ABCD-EFGH).'; return; }
    if (c === F.myCode) { er.textContent = 'Bu senin kendi kodun.'; return; }
    const r = F.add(c, '', false);
    if (r === 'var') { er.textContent = 'Bu kişi zaten listende.'; return; }
    m.remove(); FX.toast('Arkadaş eklendi', 'Uygulaması açıkken çevrimiçi görünecek.'); refreshFriends();
  };
  setTimeout(() => m.querySelector('#afIn').focus(), 50);
}
async function createRoom(invite) {
  if (busy) return; busy = true; err = ''; me = 'h'; hostInit();
  if (screen === 'home') home();
  for (let i = 0; i < 4; i++) { try { await N.host(N.newCode()); break; } catch (e) { if (e.kod !== 'dolu' || i === 3) { fail(e); return; } } }
  busy = false; screen = 'room'; saveSess(true); render();
  if (invite) {
    inviting = { f: invite, st: 'gidiyor' }; render();
    const ok = await F.invite(invite.id, N.net.code);
    if (inviting && inviting.f === invite) { inviting.st = ok ? 'gitti' : 'yok'; if (screen === 'room' && !(L && L.names.g)) render(); }
  }
}
function inviteFriend(f) { if (!me) createRoom(f); }
let joining = '';
async function joinRoom(code) {
  code = String(code || '').trim().toUpperCase();
  if (code.length < 4) { err = 'Kodu kontrol et.'; return home(); }
  if (joining === code) return;                         // aynı koda ikinci kez paralel katılma
  joining = code; setTimeout(() => { if (joining === code) joining = ''; }, 16000);
  busy = true; err = ''; me = 'g'; L = null; screen = 'room'; render();
  try { await N.join(code); } catch (e) { joining = ''; if (N.net.code === code) fail(e); return; }
  joining = ''; busy = false; saveSess(true); render();
}
function fail(e) {
  endSess(false); N.leave(); busy = false; me = null; L = null; screen = 'home'; inviting = null;
  err = e.kod === 'lib' ? 'Bağlantı bileşeni yüklenemedi. İnternetini kontrol edip uygulamayı yeniden aç.'
    : e.kod === 'yok' ? 'Bu kodla açık bir oda bulunamadı. Kodu kontrol et; oda sahibinin uygulaması açık olmalı.'
      : e.kod === 'ag' ? 'Bağlantı sunucusuna ulaşılamadı. İnternetini kontrol edip tekrar dene.' : 'Bağlantı kurulamadı, tekrar dene.';
  render();
}
function waiting() {
  const url = shareURL(), msg = `Aşgım'da oyun oynayalım mı? Oda kodu: ${N.net.code}\n${url}`;
  const inv = inviting;
  shell(`<section class="card center-t wait">${inv ? `<div class="inv-av"><span class="av big">${initial(inv.f.name)}</span><span class="ring-anim" aria-hidden="true"></span></div>
     <h2>${inv.st === 'yok' ? `${esc(inv.f.name || 'Arkadaşın')} şu an çevrimdışı` : `${esc(dat(inv.f.name || 'Arkadaşın'))} davet ${inv.st === 'gitti' ? 'gönderildi' : 'gönderiliyor…'}`}</h2>
     <p class="muted">${inv.st === 'yok' ? 'Uygulaması kapalı görünüyor. Aşağıdaki linki gönderirsen tek dokunuşla katılır.' : 'Daveti kabul ettiğinde oyunlar açılacak.'}</p>` : `<p class="muted">Oda kodun</p>`}
    <div class="bigcode ${inv && inv.st !== 'yok' ? 'small' : ''}">${esc(N.net.code)}</div>
    ${!inv || inv.st === 'yok' ? `<p>Bu kodu ya da linki partnerine gönder. Uygulaması yoksa link tarayıcıda açılır.</p>` : ''}
    <div class="share"><a class="btn pri wa" href="https://wa.me/?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">WhatsApp ile gönder</a><button class="btn ig" id="ig">Instagram'dan gönder</button>${navigator.share ? '<button class="btn" id="sh">Paylaş…</button>' : ''}<button class="btn" id="cp">Linki kopyala</button></div><p class="muted sm" id="shNote"></p>
    <p class="link-t">${esc(url)}</p><p class="muted sm">${N.net.mode === 'yerel' ? 'Yerel test modu: aynı tarayıcıda ikinci bir sekmede açın.' : 'Uygulamayı açık tut; kapatırsan oda kapanır.'}</p><div class="pulse" aria-hidden="true"></div><p class="muted">Partnerin bekleniyor…</p>
    <button class="btn sm" id="cancel">Vazgeç</button></section>`, { key: 'wait' });
  const copy = async t => { try { await navigator.clipboard.writeText(t); return true; } catch (e) { return false; } };
  $('#cp').onclick = async () => { $('#cp').textContent = await copy(url) ? 'Kopyalandı' : 'Kopyalanamadı, linki elle seç'; };
  $('#ig').onclick = async () => {
    const ok = await copy(msg); $('#shNote').textContent = ok ? 'Mesaj kopyalandı. Instagram açılınca partnerinle sohbetinize yapıştırıp gönder.' : 'Kopyalanamadı; aşağıdaki linki elle kopyalayıp Instagram\'dan gönder.';
    setTimeout(() => { const u = 'https://www.instagram.com/direct/inbox/'; if (IN_APP) location.href = u; else window.open(u, '_blank', 'noopener'); }, ok ? 700 : 1800);
  };
  const sh = $('#sh'); if (sh) sh.onclick = async () => { try { await navigator.share({ title: 'Aşgım', text: msg.split('\n')[0], url }); } catch (e) {} };
  $('#cancel').onclick = () => { endSess(); N.leave(); location.href = homeURL(); };
}
function connecting() { shell(`<section class="card center-t"><div class="pulse" aria-hidden="true"></div><p>Odaya bağlanılıyor…</p><p class="muted sm">Oda kodu ${esc(N.net.code)}</p></section>`, { key: 'conn' }); }
function lobby() {
  const meL = LOCAL ? 'h' : me, oL = meL === 'h' ? 'g' : 'h';
  shell(`<section class="lobby-h"><div class="pair"><span class="av ah">${initial(name('h'))}</span><span class="av ag">${initial(name('g'))}</span></div>
     <div><h1 class="nm2">${esc(name('h'))} <span class="amp">&</span> ${esc(name('g') || '…')}</h1><p class="muted">${LOCAL ? 'Bir oyun seçin; telefonu sırayla elden ele verin.' : 'Bir oyun seçin; ikinizin ekranında da açılır.'}</p></div>
     <div class="tot"><div><b class="cnt" data-v="${L.score[meL]}">${L.score[meL]}</b><span class="nm">${LOCAL ? esc(name(meL)) : 'Sen'}</span></div><div><b class="cnt" data-v="${L.score[oL]}">${L.score[oL]}</b><span class="nm">${esc(name(oL))}</span></div></div></section>
   <div class="lobby-act"><button class="btn sm" id="board">Puan tablosu</button><button class="btn sm" id="bdg">Rozetler ${stats().badges.length}/${Object.keys(BADGES).length}</button><button class="btn sm" id="leave">${LOCAL ? 'Bitir' : 'Odadan çık'}</button></div>
   ${GROUPS.map(([t, ids], gi) => `<h2 class="grp">${t}</h2><div class="glist">${ids.map((id, i) => { const g = G(id), tl = L.tally[id]; return `<button class="gcard art-${id}" data-g="${id}" style="--i:${gi * 3 + i}"><span class="gc-art">${ART[id]}</span><span class="gc-t"><b>${esc(g.name)}</b><small>${esc(g.desc)}</small></span>${tl ? `<em>${tl[meL]} – ${tl[oL]}</em>` : ''}</button>`; }).join('')}</div>`).join('')}`, { key: 'lobby' });
  app.querySelectorAll('.gcard').forEach(b => b.onclick = () => act({ k: '__pick', id: b.dataset.g }));
  $('#board').onclick = scoreboard; $('#bdg').onclick = badgesModal; $('#leave').onclick = leave;
  FX.countUp(app);
}
function scoreboard() {
  const meL = LOCAL ? 'h' : me, oL = meL === 'h' ? 'g' : 'h', a = name(meL), b = name(oL);
  const rows = GAMES.map(g => { const t = L.tally[g.id]; return t ? `<tr><td>${esc(g.name)}</td><td class="c${meL}">${t[meL]}</td><td class="c${oL}">${t[oL]}</td></tr>` : ''; }).join('');
  const diff = Math.abs(L.score[meL] - L.score[oL]);
  const lead = L.score[meL] === L.score[oL] ? 'Başa baş gidiyorsunuz!' : (L.score[meL] > L.score[oL] ? (LOCAL ? `${esc(a)} önde` : 'Öndesin') : `${esc(b)} önde`) + `, ${diff} puan farkla`;
  FX.modal(`<h2>Puan tablosu</h2><p class="muted">${lead}</p>
   <table class="board"><thead><tr><th>Oyun</th><th><span class="nm">${LOCAL ? esc(a) : 'Sen'}</span></th><th><span class="nm">${esc(b)}</span></th></tr></thead><tbody>${rows || '<tr><td colspan="3" class="muted">Henüz puan yok, bir oyun seçin!</td></tr>'}</tbody>
   <tfoot><tr><td>Toplam</td><td class="c${meL}">${L.score[meL]}</td><td class="c${oL}">${L.score[oL]}</td></tr><tr><td>Galibiyet</td><td>${L.wins[meL]}</td><td>${L.wins[oL]}</td></tr></tfoot></table>
   <h3 style="margin-top:14px">Bu oturumun rozetleri</h3><p>${[meL, oL].map(w => `${esc(name(w))}: ${L.badges[w].length ? L.badges[w].map(id => BADGES[id].i + ' ' + esc(BADGES[id].ad)).join(', ') : 'henüz yok'}`).join('<br>')}</p>
   <h3 style="margin-top:14px">Puanlar nasıl kazanılır?</h3><ul class="rulelist">${RULES.map(([t, r]) => `<li><b>${esc(t)}:</b> ${esc(r)}</li>`).join('')}</ul>`);
}
let lastGame = null, handoff = null, introPick = -1;
function game() {
  const g = G(L.game);
  // tek telefon: sıradaki oyuncuya geç; gizli seçimlerde önce perde
  if (LOCAL && g.seat) { const s = g.seat(L.gs); if (s && s !== me) { if (g.secret && g.secret(L.gs)) { if (handoff !== s) handoff = s; } else { me = s; handoff = null; } } else handoff = null; }
  const meL = LOCAL ? 'h' : me, oL = meL === 'h' ? 'g' : 'h', tl = L.tally[g.id] || { h: 0, g: 0 }, o = me === 'h' ? 'g' : 'h';
  let root = $('#gameRoot');
  if (lastGame !== g.id || !root) {
    if (root) clearInterval(root._tm); lastGame = g.id;
    shell(`<section class="game-h"><button class="btn sm" id="back">← Oyunlar</button><h1>${esc(g.name)}</h1><button class="btn sm round" id="help" aria-label="Nasıl oynanır?">?</button>
       <div class="gscore"><span><span class="nm">${LOCAL ? esc(name(meL)) : 'Sen'}</span> <b id="sMe" class="c${meL}">${tl[meL]}</b></span><span><b id="sO" class="c${oL}">${tl[oL]}</b> <span class="nm">${esc(name(oL))}</span></span></div></section><section class="card game g-${g.id}" id="gameRoot"></section>`, { key: 'game:' + g.id });
    root = $('#gameRoot'); $('#back').onclick = () => act({ k: '__lobby' }); $('#help').onclick = () => howto(g.id);
    if (introPick !== L.pickN) { introPick = L.pickN; const seen = store.get('seen', []); FX.intro({ art: ART[g.id], title: g.name, desc: g.desc, steps: seen.includes(g.id) ? null : HOWTO[g.id], id: g.id }); if (!seen.includes(g.id)) store.set('seen', [...seen, g.id]); }
  } else { FX.setNum($('#sMe'), tl[meL]); FX.setNum($('#sO'), tl[oL]); }
  if (handoff) {
    clearInterval(root._tm); root.dataset.round = ''; root._q = null;
    root.innerHTML = `<div class="handoff"><div class="ho-av c${handoff}">${initial(name(handoff))}</div><h2>Sıra ${esc(loc(name(handoff)))}</h2><p class="muted">Telefonu ${esc(dat(name(handoff)))} ver. Seçimler gizli, bakmak yok!</p><button class="btn pri big" id="ready">Hazırım, ben ${esc(name(handoff))}</button></div>`;
    $('#ready').onclick = () => { me = handoff; handoff = null; render(); };
    return;
  }
  g.view(root, L.gs, { me, other: o, name, act, send: N.send, now, local: LOCAL });
}

// ---------- arkadaş davetleri ----------
F.start({
  getName: () => myName() || 'Bir arkadaşın',
  onChange: () => refreshFriends(),
  onNote: t => FX.toast(esc(t)),
  onInvite: ({ from, name: nm, code }) => {
    if (!code) return;
    if (me) { FX.toast(`💌 <b>${esc(nm || 'Arkadaşın')}</b> seni oyuna çağırdı`, 'Şu an başka bir odadasın.'); F.decline(from); return; }
    FX.invite({ name: nm || 'Arkadaşın', onYes: () => { if (!myName()) store.set('name', 'Misafir'); joinRoom(code); }, onNo: () => F.decline(from) });
  }
});

// ---------- davet linkleri: uygulamada aç ----------
const APP_PKG = 'com.semihcandurnaz.asgim';
const IS_ANDROID = /android/i.test(navigator.userAgent);
function codeFromUrl(u) { try { const x = new URL(u); return (x.searchParams.get('oda') || '').trim().toUpperCase(); } catch (e) { return ''; } }
// uygulama içi: asgim://katil?oda=KOD ile açıldıysa doğrudan odaya gir
let lastInvite = '', lastInviteT = 0;
function openInvite(code) {
  code = String(code || '').trim().toUpperCase(); if (!code) return;
  // aynı davet hem getLaunchUrl hem appUrlOpen ile gelebilir: ikinci kez katılmaya çalışma
  if (code === lastInvite && Date.now() - lastInviteT < 20000) return;
  lastInvite = code; lastInviteT = Date.now();
  if (me && N.net.code === code) return;              // zaten bu odadayız
  if (me) { endSess(false); N.leave(); me = null; L = null; busy = false; }   // eski/ölü bir odadaysa bırak, yeni davete geç
  qsCode = code;
  if (myName()) joinRoom(code); else { screen = 'home'; err = ''; render(); const n = $('#nm'); if (n) n.focus(); }
}
if (IN_APP && CapApp) {
  CapApp.addListener('appUrlOpen', e => openInvite(codeFromUrl(e && e.url)));
  if (CapApp.getLaunchUrl) CapApp.getLaunchUrl().then(r => { if (r && r.url) openInvite(codeFromUrl(r.url)); }).catch(() => { });
}
// web: Android'de davet linki açılınca uygulamayı başlatmayı dene; uygulama yoksa site açık kalır
function appIntent(code) {
  const fb = new URL(location.href); fb.searchParams.set('web', '1');
  return `intent://katil?oda=${encodeURIComponent(code)}#Intent;scheme=asgim;package=${APP_PKG};S.browser_fallback_url=${encodeURIComponent(fb.toString())};end`;
}
if (!IN_APP && IS_ANDROID && qsCode && !LOCAL && !new URLSearchParams(location.search).has('yerel')) {
  window.__appLink = appIntent(qsCode);
  if (!new URLSearchParams(location.search).has('web')) setTimeout(() => { location.href = window.__appLink; }, 150);
}

async function restoreSess() {
  const ss = store.get('oturum', null);
  if (!ss || !ss.code || Date.now() - ss.t > SESS_MAX || (qsCode && qsCode.toUpperCase() !== ss.code)) { if (ss) store.set('oturum', null); return false; }
  if (ss.me === 'g') { joinRoom(ss.code).then(() => { if (me === 'g') FX.toast('Odaya geri dönüldü', 'Oyun kaldığı yerden devam ediyor.'); }); return true; }
  if (ss.me === 'h' && ss.L) {
    me = 'h'; L = ss.L; L.ver += 1000; seenEv = L.evn; screen = 'room'; busy = true; render();
    for (let i = 0; i < 8; i++) {
      try { await N.host(ss.code); busy = false; saveSess(true); render(); FX.toast('Odaya geri dönüldü', 'Oyun kaldığı yerden devam ediyor.'); return true; }
      catch (e) { if (e.kod !== 'dolu' || i === 7) { fail(e); return true; } await new Promise(r => setTimeout(r, 1500)); }
    }
  }
  return false;
}
if (!IN_APP) {
  // tarayıcının geri tuşu odadan atmasın: oyundaysa lobiye, lobideyse çıkış onayı
  history.replaceState({ a: 0 }, ''); history.pushState({ a: 1 }, '');
  addEventListener('popstate', () => {
    if (!me || leaving) { history.back(); return; }
    history.pushState({ a: 1 }, '');
    if (document.querySelector('.modal')) { document.querySelector('.modal').remove(); return; }
    if (L && L.game) { act({ k: '__lobby' }); return; }
    leave();
  });
  addEventListener('beforeunload', e => { if (me && !LOCAL && !leaving) { saveSess(true); e.preventDefault(); e.returnValue = ''; } });
}
addEventListener('pagehide', () => { if (me && !leaving) saveSess(true); });
document.addEventListener('visibilitychange', () => { if (document.hidden && me && !leaving) saveSess(true); });

FX.splash();
restoreSess();
render();
