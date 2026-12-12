// Yeni oyunlar: Halat Çekme, Emoji Bilmece, Hafıza Zinciri, Tam Zamanında, Tahmin Ustası.
// Aynı sözleşme: durum (gs) yalnızca oda sahibinde reduce ile değişir; view(root, gs, v) arayüzü çizer.
// Gerçek zamanlı ekranlar (halat, sayaçlar) her senkronda baştan çizilmez: yapı değişmediyse yalnızca
// değişen parçalar güncellenir; böylece dokunuşlar, animasyonlar ve yazılan metin kaybolmaz.
import { EMOJI, TAHMIN } from './data2.js';
import { loc, gen } from './tr.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const other = w => w === 'h' ? 'g' : 'h';
const N = (v, w) => `<span class="nm c${w}">${esc(v.name(w))}</span>`;
const you = (v, w) => !v.local && w === v.me;
const first = s => String(s).trim().split(/\s+/)[0];
const WIN = (v, w) => you(v, w) ? 'Kazandın!' : `${N(v, w)} kazandı!`;
const result = (v, w) => w ? `<p class="turn big ${w === v.me || v.local ? 'mine' : 'lost'}">${WIN(v, w)}${!v.local && w !== v.me ? '<span class="sub">Bir dahaki sefere! Rövanş ister misin?</span>' : ''}</p>` : '<p class="turn big">Berabere!<span class="sub">Kimse kaybetmedi, bir tur daha?</span></p>';
// Net sonuç kartı: kazanan büyük, kaybeden altında; sayı kalabalığı yok
const finalCard = (v, w, sub = {}) => {
  if (!w) return `<div class="fin draw"><div class="fin-ic">🤝</div><h3>Berabere!</h3>${sub.d ? `<p>${sub.d}</p>` : ''}</div>`;
  const l = other(w), wn = you(v, w) ? 'Sen kazandın!' : `${N(v, w)} kazandı!`, ln = you(v, l) ? 'Sen kaybettin' : `${N(v, l)} kaybetti`;
  return `<div class="fin ${you(v, w) || v.local ? 'won' : 'lost'}"><div class="fin-ic">${you(v, l) ? '💪' : '🏆'}</div><h3>${wn}</h3>${sub.w ? `<p class="fin-w">${sub.w}</p>` : ''}<p class="fin-l">${ln}${sub.l ? ` · ${sub.l}` : ''}</p></div>`;
};
const roundCard = (v, w, sub = {}) => {
  if (!w) return `<div class="rcard"><b>Bu tur berabere</b>${sub.d ? `<small>${sub.d}</small>` : ''}</div>`;
  const l = other(w);
  return `<div class="rcard"><div class="rc-w"><span class="rc-ic">🏆</span><b>${you(v, w) ? 'Turu sen aldın' : `Turu ${N(v, w)} aldı`}</b>${sub.w ? `<small>${sub.w}</small>` : ''}</div><div class="rc-l"><span>${you(v, l) ? 'Sen' : N(v, l)}</span>${sub.l ? `<small>${sub.l}</small>` : ''}</div></div>`;
};
const trLow = s => String(s).toLocaleLowerCase('tr-TR').trim();
const plain = s => trLow(s).replace(/[çğıöşüâîû]/g, c => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' }[c])).replace(/[^a-z0-9]+/g, '');
const lev = (a, b) => { const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; };
const rnd = n => Math.floor(Math.random() * n);
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const fmtNum = (n, d = 0) => Number(n).toLocaleString('tr-TR', { maximumFractionDigits: d });
const sec = t => (t / 1000).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const vib = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) { } };
const N1 = (v, w) => `<span class="nm c${w}">${esc(first(v.name(w)))}</span>`;
const scoreRow = (v, s, mid) => { const a = v.local ? 'h' : v.me, b = v.local ? 'g' : v.other; return `<div class="score-row sr2"><span>${v.local ? N1(v, a) : 'Sen'} <b class="c${a}">${s[a]}</b></span><span class="muted sm mid">${mid}</span><span><b class="c${b}">${s[b]}</b> ${N1(v, b)}</span></div>`; };

// Kısa sesler (Hafıza Zinciri renkleri). Ses kapalıysa ya da tarayıcı izin vermezse sessizce geçilir.
let AC = null;
function tone(f, ms = 220) {
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    if (AC.state === 'suspended') AC.resume();
    const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime;
    o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.07, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
    o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + ms / 1000 + 0.05);
  } catch (e) { }
}

// ======================= HALAT ÇEKME =======================
const TUG_MS = 10000, TUG_LINE = 36, TUG_MAX_BATCH = 25, TUG_WIN = 5;
const tug = {
  id: 'tug', name: 'Halat Çekme', desc: 'Her tur 10 saniye: hızlı dokun, mendili kendi tarafına çek. 5 turu ilk alan kazanır.',
  init: () => ({ ready: { h: false, g: false }, startAt: 0, endAt: 0, taps: { h: 0, g: 0 }, fin: false, w: null, n: 0, rw: { h: 0, g: 0 }, round: 1, done: null }),
  seat: () => null,
  reduce(gs, a, who, ctx) {
    const now = ctx.now();
    const begin = () => { gs.startAt = now + 3200; gs.endAt = gs.startAt + TUG_MS; gs.taps = { h: 0, g: 0 }; gs.fin = false; gs.w = null; };
    const finish = w => { gs.fin = true; gs.w = w; if (w) gs.rw[w]++; if (w && gs.rw[w] >= TUG_WIN) { gs.done = w; ctx.award(w, 1, 'Halat galibiyeti'); ctx.win(w); } };
    if (a.k === 'ready' && !gs.startAt) { gs.ready[who] = true; if (gs.ready.h && gs.ready.g) begin(); }
    else if (a.k === 'tap' && gs.startAt && !gs.fin && now >= gs.startAt - 250 && now <= gs.endAt + 600) {
      gs.taps[who] += Math.max(0, Math.min(TUG_MAX_BATCH, a.n | 0)); gs.n++;
      const d = gs.taps.h - gs.taps.g;
      if (Math.abs(d) >= TUG_LINE) finish(d > 0 ? 'h' : 'g');
    }
    else if (a.k === 'tick' && gs.startAt && !gs.fin && now > gs.endAt + 700) { const d = gs.taps.h - gs.taps.g; finish(d > 0 ? 'h' : d < 0 ? 'g' : null); }
    else if (a.k === 'next' && gs.fin && !gs.done) { gs.round++; begin(); }
    else if (a.k === 'again' && gs.done) { const n = tug.init(); return n; }
    return gs;
  },
  tick: (gs, now) => gs.startAt && !gs.fin && now > gs.endAt + 700,
  view(root, gs, v) {
    root._gs = gs; root._v = v;
    const phase = !gs.startAt ? 'lobby' : gs.fin ? 'done' : 'play';
    const key = phase + (phase === 'lobby' ? JSON.stringify(gs.ready) : '') + (gs.fin ? gs.w + gs.done : '') + gs.startAt;
    if (root._k !== key) { root._k = key; tugBuild(root, gs, v, phase); }
    tugUpdate(root);
  }
};
// Halat yönü: online'da sen hep soldasın; tek telefonda sol oyuncu 1 (h), sağ oyuncu 2 (g)
const tugSides = v => v.local ? ['h', 'g'] : [v.me, v.other];
function tugBuild(root, gs, v, phase) {
  clearInterval(root._ti); clearInterval(root._tf);
  const [L, R] = tugSides(v);
  const rope = `<div class="tug" aria-hidden="true">
     <div class="tug-field"><span class="tug-line l"></span><span class="tug-line r"></span><span class="tug-mid"></span>
       <div class="tug-rope"><span class="tug-cord"></span><span class="tug-flag">🎀</span><span class="tug-cord"></span></div><span class="tug-guy c${L}"><i></i></span><span class="tug-guy c${R} r"><i></i></span></div>
     <div class="tug-names"><span>${v.local ? N(v, L) : 'Sen'}</span><b class="tug-clock" id="tugClock">10,0</b><span>${N(v, R)}</span></div></div>`;
  if (phase === 'lobby') {
    root.innerHTML = `${rope}<p class="turn">${gs.ready[v.me] && !v.local ? `${N(v, v.other)} bekleniyor…` : 'İkiniz de hazır olunca 3-2-1 ile başlar.'}</p>
      <div class="center">${v.local ? '<button class="btn pri big" data-go>Başlat</button>' : `<button class="btn pri big" data-go ${gs.ready[v.me] ? 'disabled' : ''}>${gs.ready[v.me] ? 'Hazırsın ✓' : 'Hazırım'}</button>`}</div>
      <p class="muted sm center-t">Her tur 10 saniye. Mendili kendi çizgine geçiren ya da süre bitince önde olan turu alır. 5 turu ilk alan kazanır.</p>`;
    root.querySelector('[data-go]').onclick = () => { if (v.local) { v.act({ k: 'ready', as: 'h' }); v.act({ k: 'ready', as: 'g' }); } else v.act({ k: 'ready' }); };
    return;
  }
  if (phase === 'done') {
    const w = gs.w, l = w && other(w);
    if (gs.done) {
      root.innerHTML = `${scoreRow(v, gs.rw, `ilk ${TUG_WIN} turu alan kazanır`)}${finalCard(v, gs.done, { w: `${gs.rw[gs.done]} – ${gs.rw[other(gs.done)]}` })}<div class="center"><button class="btn pri" data-again>Rövanş</button></div>`;
      root.querySelector('[data-again]').onclick = () => v.act({ k: 'again' }); return;
    }
    root.innerHTML = `${scoreRow(v, gs.rw, `ilk ${TUG_WIN} turu alan kazanır`)}${rope}${roundCard(v, w, w ? { w: `${gs.taps[w]} dokunuş`, l: `${gs.taps[l]} dokunuş` } : { d: 'İkiniz de aynı güçte çektiniz.' })}
      <div class="center"><button class="btn pri big" data-next>${gs.round + 1}. tura başla</button></div>`;
    root.querySelector('[data-next]').onclick = () => v.act({ k: 'next' });
    return;
  }
  // oyun: dokunma alanları (tek telefonda iki alan; üstteki ters çevrilmiş)
  const pad = (w, top) => `<button class="tug-pad c${w} ${top ? 'top' : ''}" data-w="${w}" aria-label="${esc(v.name(w))} için çek"><span class="tp-in"><b>ÇEK!</b><small>${v.local ? esc(v.name(w)) : 'Hızlı hızlı dokun'}</small></span></button>`;
  const rs = `<p class="tug-round">${gs.round}. tur · <b class="c${L}">${gs.rw[L]}</b> – <b class="c${R}">${gs.rw[R]}</b></p>`;
  root.innerHTML = v.local ? `<div class="tug-split">${pad('g', true)}${rs}${rope}<p class="tug-count" id="tugCount"></p>${pad('h', false)}</div>`
    : `${rs}${rope}<p class="tug-count" id="tugCount"></p>${pad(v.me, false)}`;
  // dokunuşlar biriktirilip 120 ms'de bir gönderilir; düğme oyun boyunca yeniden çizilmez
  const pend = { h: 0, g: 0 }; root._pend = pend;
  root.querySelectorAll('.tug-pad').forEach(b => {
    const w = b.dataset.w;
    b.addEventListener('pointerdown', e => {
      e.preventDefault();
      const g2 = root._gs, now = v.now();
      if (!g2 || g2.fin || now < g2.startAt - 100 || now > g2.endAt) return;
      pend[w]++; b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit');
      tugUpdate(root);
    }, { passive: false });
    b.addEventListener('contextmenu', e => e.preventDefault());
  });
  root._tf = setInterval(() => { if (!root.isConnected) { clearInterval(root._tf); clearInterval(root._ti); return; } for (const w of ['h', 'g']) if (pend[w]) { const n = Math.min(pend[w], TUG_MAX_BATCH); pend[w] -= n; v.act(v.local ? { k: 'tap', n, as: w } : { k: 'tap', n }); } }, 120);
  root._ti = setInterval(() => tugUpdate(root), 100);
}
function tugUpdate(root) {
  const gs = root._gs, v = root._v; if (!gs || !v) return;
  const [L, R] = tugSides(v), p = root._pend || { h: 0, g: 0 };
  const tl = gs.taps[L] + (p[L] || 0), tr = gs.taps[R] + (p[R] || 0);
  const pos = Math.max(-1, Math.min(1, (tl - tr) / TUG_LINE)); // +1: sol tarafa (sana) tamamen geçti
  const rp = root.querySelector('.tug-rope'), fd = root.querySelector('.tug-field'); if (rp) { rp.style.setProperty('--x', (-pos * 38 / 1.8).toFixed(2) + '%'); fd.classList.toggle('lean-l', pos > 0.08); fd.classList.toggle('lean-r', pos < -0.08); }
  const now = v.now(), clock = root.querySelector('#tugClock'), cnt = root.querySelector('#tugCount');
  if (clock) { const left = gs.startAt ? Math.max(0, Math.min(TUG_MS, gs.endAt - now)) : TUG_MS; clock.textContent = (left / 1000).toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }); clock.classList.toggle('low', gs.startAt && left < 3000 && !gs.fin); }
  if (cnt) {
    const c = Math.ceil((gs.startAt - now) / 1000);
    const txt = gs.fin ? '' : c > 0 ? String(c) : now - gs.startAt < 700 ? 'ÇEK!' : '';
    if (cnt.textContent !== txt) { cnt.textContent = txt; cnt.classList.remove('pop'); void cnt.offsetWidth; if (txt) cnt.classList.add('pop'); }
  }
  root.querySelectorAll('.tug-pad').forEach(b => b.disabled = gs.fin || now < gs.startAt - 100);
}

// ======================= EMOJİ BİLMECE =======================
const EMO_ROUNDS = 10, EMO_MS = [0, 60000, 60000, 70000, 80000, 90000], EMO_HINT = 0.4;   // sürenin son %40'ında ipucu
const emoPick = used => { // 10 bulmaca: seviye 1,1,2,2,3,3,4,4,5,5 — kolaydan zora
  const out = [];
  for (const lv of [1, 1, 2, 2, 3, 3, 4, 4, 5, 5]) {
    let pool = EMOJI.map((_, i) => i).filter(i => EMOJI[i][3] === lv && !used.includes(i) && !out.includes(i));
    if (!pool.length) pool = EMOJI.map((_, i) => i).filter(i => EMOJI[i][3] === lv && !out.includes(i));
    out.push(pool[rnd(pool.length)]);
  }
  return out;
};
// kelimeleri ayır (Türkçe harfler sadeleşir: ç→c, ı→i …)
const words = s => trLow(s).split(/[^a-zçğıöşüâîû0-9]+/i).map(plain).filter(Boolean);
const cpre = (a, b) => { let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++; return i; };
// iki kelime "aynı" sayılır mı: küçük yazım hatası ya da ek farkı (sıvama/sıvamak, paçaları/paçayı, görmeden/görmedan)
function wordOk(a, w) {
  if (a === w) return true;
  if (a.length <= 3) return a === w;
  if (lev(a, w) <= (a.length >= 7 ? 2 : 1)) return true;
  return a.length >= 5 && w.length >= 4 && cpre(a, w) >= 4;   // aynı kök, farklı ek
}
// uzun cevaplarda (deyim, atasözü, film adı) kelime kelime karşılaştır: kelimelerin çoğu doğruysa kabul
function phraseOk(gw, aw) {
  if (aw.length < 3 || gw.length > aw.length + 2) return false;
  const used = new Set(); let hit = 0;
  for (const a of aw) { const k = gw.findIndex((w, i) => !used.has(i) && wordOk(a, w)); if (k >= 0) { used.add(k); hit++; } }
  return hit >= Math.ceil(aw.length * 0.8);
}
function emoMatch(guess, idx) {
  const g = plain(guess); if (!g) return 0;
  const gw = words(guess);
  const [, ans, , , alts] = EMOJI[idx];
  let best = 9;
  for (const a of [ans, ...alts]) {
    const p = plain(a); if (g === p) return 2;
    const tol = p.length >= 24 ? 4 : p.length >= 16 ? 3 : p.length >= 8 ? 2 : p.length >= 5 ? 1 : 0;
    const d = lev(g, p); if (d <= tol) return 2;
    if (phraseOk(gw, words(a))) return 2;
    best = Math.min(best, d - tol);
  }
  return best <= 2 ? 1 : 0; // 1: çok yakın
}
// ipucu cevabı vermesin: kelime sayısı, her kelimenin harf sayısı ve yalnızca ilk kelimenin baş harfi
const emoHint = ans => {
  const ws = ans.split(' ');
  const shape = ws.map((w, k) => [...w].map((c, i) => k === 0 && i === 0 ? c.toLocaleUpperCase('tr-TR') : '_').join(' ')).join('   ');
  return `${ws.length} kelime · ${shape}`;
};
const emoji = {
  id: 'emoji', name: 'Emoji Bilmece', desc: 'Emojilerin anlattığı filmi, atasözünü, yemeği ya da yeri bul. Kolaydan zora 10 bulmaca.',
  init: (used = []) => { const list = emoPick(used); return { list, i: 0, endsAt: 0, solved: { h: false, g: false }, first: null, pass: { h: false, g: false }, pts: { h: 0, g: 0 }, reveal: false, msg: { h: '', g: '' }, tries: { h: 0, g: 0 }, done: null, used: used.concat(list).slice(-120), started: false }; },
  seat: () => null,
  reduce(gs, a, who, ctx) {
    const now = ctx.now(), idx = gs.list[gs.i], lv = EMOJI[idx][3];
    const endRound = () => { gs.reveal = true; gs.endsAt = 0; };
    if (a.k === 'start' && !gs.started) { gs.started = true; gs.endsAt = now + EMO_MS[lv]; }
    else if (a.k === 'guess' && gs.started && !gs.reveal && !gs.solved[who] && !gs.pass[who]) {
      gs.tries[who]++;
      const m = emoMatch(String(a.w || '').slice(0, 80), idx);
      if (m === 2) {
        gs.solved[who] = true; gs.pts[who] += 1; gs.msg[who] = '';
        if (!gs.first) { gs.first = who; gs.pts[who] += 1; ctx.cheer(who, 'Bildi!'); }
        if ((gs.solved.h || gs.pass.h) && (gs.solved.g || gs.pass.g)) endRound();
      } else gs.msg[who] = m === 1 ? 'Çok yakın! Yazımı kontrol et.' : 'Olmadı, bir daha dene.';
    }
    else if (a.k === 'pass' && gs.started && !gs.reveal && !gs.solved[who]) { gs.pass[who] = true; if ((gs.solved.h || gs.pass.h) && (gs.solved.g || gs.pass.g)) endRound(); }
    else if (a.k === 'tick' && gs.started && !gs.reveal && now > gs.endsAt) endRound();
    else if (a.k === 'next' && gs.reveal && !gs.done) {
      if (gs.i + 1 >= gs.list.length) {
        const w = gs.pts.h > gs.pts.g ? 'h' : gs.pts.g > gs.pts.h ? 'g' : null; gs.done = w || 'draw';
        if (w) { ctx.award(w, 1, 'Emoji galibiyeti'); ctx.win(w); } else ctx.draw();
      } else { gs.i++; gs.reveal = false; gs.solved = { h: false, g: false }; gs.pass = { h: false, g: false }; gs.first = null; gs.msg = { h: '', g: '' }; gs.tries = { h: 0, g: 0 }; gs.endsAt = now + EMO_MS[EMOJI[gs.list[gs.i]][3]]; }
    }
    else if (a.k === 'again' && gs.done) { const n = emoji.init(gs.used); n.started = true; n.endsAt = now + EMO_MS[1]; return n; }
    return gs;
  },
  tick: (gs, now) => gs.started && !gs.reveal && now > gs.endsAt,
  view(root, gs, v) {
    root._gs = gs;
    const idx = gs.list[gs.i], [emo, ans, cat, lv] = EMOJI[idx];
    const seat = v.local ? (root._seat || 'h') : v.me;
    const key = [gs.i, gs.started, gs.reveal, gs.done, gs.solved.h, gs.solved.g, gs.pass.h, gs.pass.g, gs.msg.h, gs.msg.g, gs.tries.h, gs.tries.g, seat].join('|');
    if (root._k === key) return; const newQ = root._qi !== gs.i + '' + gs.done; root._k = key; root._qi = gs.i + '' + gs.done;
    const typed = root.querySelector('#emIn') ? root.querySelector('#emIn').value : '';
    const hadFocus = document.activeElement && document.activeElement.id === 'emIn';
    clearInterval(root._tm);
    const head = `${scoreRow(v, gs.pts, `Bulmaca ${Math.min(gs.i + 1, EMOJI_ROUNDS())}/${gs.list.length}`)}`;
    if (gs.done) { const dw = gs.done === 'draw' ? null : gs.done; root.innerHTML = `${head}${finalCard(v, dw, dw ? { w: `${gs.pts[dw]} – ${gs.pts[other(dw)]} puan` } : { d: `${gs.pts.h} – ${gs.pts.g} puan` })}<div class="center"><button class="btn pri" data-again>Yeni 10 bulmaca</button></div>`; root.querySelector('[data-again]').onclick = () => v.act({ k: 'again' }); return; }
    if (!gs.started) {
      root.innerHTML = `${head}<div class="emo-card intro-c"><p class="emo-big">🎬🍝🌍</p><p>Her bulmacada emojiler bir şeyi anlatır: film, dizi, yemek, yer, deyim ya da atasözü. Kategori üstte yazar.</p><p class="muted sm">Bilen 1 puan, ilk bilen +1 puan alır. Sürenin sonuna doğru küçük bir ipucu açılır. Bulmacalar kolaydan zora gider.</p></div><div class="center"><button class="btn pri big" data-start>Başla</button></div>`;
      root.querySelector('[data-start]').onclick = () => v.act({ k: 'start' }); return;
    }
    const me = seat, o = other(me);
    const status = w => gs.solved[w] ? `<span class="pill ok">✓ bildi${gs.first === w ? ' · ilk!' : ''}</span>` : gs.pass[w] ? '<span class="pill">pas</span>' : '<span class="pill wait">düşünüyor…</span>';
    root.innerHTML = `${head}
      <div class="emo-card ${newQ ? 'enter' : ''}"><div class="emo-cat"><small>Kategori</small><b>${CAT_IC[cat] || '❓'} ${esc(cat)}</b></div>
        <div class="emo-meta"><span class="lv lv${lv}">${LV_TXT[lv]}</span><span class="timer" id="emT"></span></div>
        <p class="emo-big" aria-label="Emoji bulmacası">${graphemes(emo).map((s, i) => `<span style="--i:${i}">${s}</span>`).join('')}</p>
        <p class="emo-hint" id="emH" hidden></p></div>
      ${gs.reveal ? `<div class="emo-ans"><small>Cevap</small><b>${esc(ans.toLocaleUpperCase('tr-TR'))}</b></div>
          <div class="emo-who">${['h', 'g'].map(w => `<div class="${gs.solved[w] ? 'ok' : 'no'}"><span>${gs.solved[w] ? '✓' : '✗'}</span><b>${you(v, w) ? 'Sen' : N(v, w)}</b><small>${gs.solved[w] ? (gs.first === w ? 'ilk bilen · +2' : 'bildi · +1') : gs.pass[w] ? 'pas geçti' : 'bilemedi'}</small></div>`).join('')}</div>
          <div class="center"><button class="btn pri" data-next>${gs.i + 1 >= gs.list.length ? 'Sonucu gör' : 'Sonraki bulmaca'}</button></div>`
        : `${v.local ? `<div class="seg" role="tablist" aria-label="Tahmin eden">${['h', 'g'].map(w => `<button class="${w === me ? 'on' : ''}" data-seat="${w}" ${gs.solved[w] || gs.pass[w] ? 'disabled' : ''}>${esc(v.name(w))} ${gs.solved[w] ? '✓' : ''}</button>`).join('')}</div>` : `<p class="center-t sm emo-st">${N(v, o)} ${status(o)}</p>`}
          ${gs.solved[me] ? `<p class="turn mine">Bildin! ${v.local ? '' : `${N(v, o)} bekleniyor…`}</p>` : gs.pass[me] ? `<p class="turn">Pas geçtin. ${v.local ? '' : `${N(v, o)} bekleniyor…`}</p>` :
          `<form class="row guess-f"><label class="vh" for="emIn">Tahminin</label><input id="emIn" autocomplete="off" autocapitalize="off" maxlength="80" placeholder="Tahminini yaz"><button class="btn pri">Gönder</button></form>
           ${gs.msg[me] ? `<p class="note ${gs.msg[me].startsWith('Çok') ? 'warm' : ''}">${esc(gs.msg[me])}</p>` : ''}
           <div class="center"><button class="btn sm" data-pass>Pas geç</button></div>`}`}`;
    const f = root.querySelector('form');
    if (f) { const i = f.querySelector('input'); if (!newQ) i.value = typed; f.onsubmit = e => { e.preventDefault(); if (i.value.trim()) v.act(v.local ? { k: 'guess', w: i.value, as: me } : { k: 'guess', w: i.value }); i.select(); }; if (hadFocus || (newQ && !v.local)) i.focus({ preventScroll: true }); }
    root.querySelectorAll('[data-seat]').forEach(b => b.onclick = () => { root._seat = b.dataset.seat; root._k = ''; emoji.view(root, root._gs, v); });
    if (v.local && (gs.solved[me] || gs.pass[me]) && !(gs.solved[o] || gs.pass[o])) { root._seat = o; root._k = ''; setTimeout(() => emoji.view(root, root._gs, v), 900); }
    const pb = root.querySelector('[data-pass]'); if (pb) pb.onclick = () => v.act(v.local ? { k: 'pass', as: me } : { k: 'pass' });
    const nb = root.querySelector('[data-next]'); if (nb) nb.onclick = () => { root._seat = 'h'; v.act({ k: 'next' }); };
    const t = root.querySelector('#emT'), h = root.querySelector('#emH'), total = EMO_MS[lv];
    const upd = () => {
      if (!root.isConnected) return clearInterval(root._tm);
      const g2 = root._gs; if (!g2 || g2.reveal || !t) { if (t) t.innerHTML = ''; return; }
      const left = Math.max(0, g2.endsAt - v.now()), s = Math.ceil(left / 1000);
      t.innerHTML = `<span class="ring" style="--p:${(left / total).toFixed(3)}"><b>${s}</b></span>`; t.classList.toggle('low', s <= 10);
      if (h && left <= total * EMO_HINT && h.hidden) { h.hidden = false; h.innerHTML = `İpucu: <b>${esc(emoHint(ans))}</b>`; }
    };
    upd(); if (!gs.reveal) root._tm = setInterval(upd, 250);
  }
};
const EMOJI_ROUNDS = () => EMO_ROUNDS;
const CAT_IC = { 'Film': '🎬', 'Türk filmi': '🎬', 'Çizgi film': '🧸', 'Dizi': '📺', 'Masal': '📖', 'Yemek': '🍽️', 'Yiyecek': '🍽️', 'Tatlı': '🍰', 'İçecek': '🥤', 'Atasözü': '📜', 'Deyim': '💬', 'Meslek': '👷', 'Yer': '📍', 'Şehir': '🏙️', 'Ülke': '🌍', 'Gelenek': '🎉', 'Kutlama': '🎉', 'Kavram': '💡', 'Etkinlik': '🎯', 'Eşya': '🧰', 'Bitki': '🌱', 'Doğa': '🌿', 'Kış': '❄️', 'Zaman': '🕰️' };
const LV_TXT = ['', 'Çok kolay', 'Kolay', 'Orta', 'Zor', 'Çok zor'];
const graphemes = s => { try { if (Intl.Segmenter) return [...new Intl.Segmenter('tr', { granularity: 'grapheme' }).segment(s)].map(x => x.segment); } catch (e) { } return Array.from(s).filter(c => !/[\u200d\ufe0f]/.test(c)); };

// ======================= HAFIZA ZİNCİRİ =======================
// Hep aynı 4 büyük kutu kullanılır; zincir uzadıkça kutular küçülmez, yalnızca sayaç artar.
const SIM_COL = ['#ef4444', '#3b82f6', '#22c55e', '#f59e0b'], SIM_TONE = [330, 392, 494, 587], SIM_NAME = ['Kırmızı', 'Mavi', 'Yeşil', 'Sarı'];
const simStep = len => Math.max(330, 620 - len * 14);                 // zincir uzadıkça biraz hızlanır
const simShowMs = len => 900 + len * simStep(len);
const SIM_TAP_MS = 7000;
const simon = {
  id: 'simon', name: 'Hafıza Zinciri', desc: 'Önceki renk sırasını aynen tekrarla, sonuna bir renk ekle. Sırayı ilk şaşıran kaybeder.',
  init: (turn = 'h') => ({ seq: [], turn, pos: 0, pid: 1, lost: null, why: '', dead: 0, flash: null, fn: 0, best: 0, started: false }),
  seat: gs => gs.lost ? null : gs.turn,
  reduce(gs, a, who, ctx) {
    const now = ctx.now();
    if (a.k === 'start' && !gs.started) { gs.started = true; gs.dead = now + SIM_TAP_MS + 1500; }
    else if (a.k === 'tap' && gs.started && !gs.lost && who === gs.turn) {
      const c = a.c | 0; if (c < 0 || c > 3) return gs;
      if (a.pid !== gs.pid) return gs;                                  // eski bir oynatmaya ait dokunuş
      gs.flash = { c, who }; gs.fn++;
      if (gs.pos < gs.seq.length) {
        if (c !== gs.seq[gs.pos]) { gs.lost = who; gs.why = `${gs.pos + 1}. renk ${SIM_NAME[gs.seq[gs.pos]].toLocaleLowerCase('tr-TR')} olacaktı.`; ctx.award(other(who), 1, 'Hafıza galibiyeti'); ctx.win(other(who)); return gs; }
        gs.pos++; gs.dead = now + SIM_TAP_MS; if (gs.pos === gs.seq.length) gs.okN = (gs.okN || 0) + 1;
      } else {
        gs.seq.push(c); gs.best = gs.seq.length; gs.turn = other(who); gs.pos = 0; gs.pid++; gs.dead = now + simShowMs(gs.seq.length) + SIM_TAP_MS;
      }
    }
    else if (a.k === 'tick' && gs.started && !gs.lost && now > gs.dead) { gs.lost = gs.turn; gs.why = 'Süre doldu.'; ctx.award(other(gs.turn), 1, 'Hafıza galibiyeti'); ctx.win(other(gs.turn)); }
    else if (a.k === 'again' && gs.lost) { const n = simon.init(gs.lost); n.started = true; n.dead = now + SIM_TAP_MS + 1500; return n; }
    return gs;
  },
  tick: (gs, now) => gs.started && !gs.lost && now > gs.dead,
  view(root, gs, v) {
    root._gs = gs;
    const my = gs.turn === v.me && !gs.lost;
    if (!root.querySelector('.sim') || root._lost !== gs.lost || root._st !== gs.started) {
      root._lost = gs.lost; root._st = gs.started; root._pidShown = 0; root._okN = gs.okN || 0;
      root.innerHTML = `<div class="sim-top"><span class="muted sm">Zincir</span><b class="sim-len" id="simLen">0</b><span class="timer" id="simT"></span></div>
        <p class="turn" id="simTurn"></p><p class="sim-ok" id="simOk" aria-live="polite"></p>
        <div class="sim" role="group" aria-label="Renk kutuları">${SIM_COL.map((c, i) => `<button class="sim-b" data-c="${i}" style="--c:${c}" aria-label="${SIM_NAME[i]}"></button>`).join('')}</div>
        <div id="simEnd"></div>`;
      root.querySelectorAll('.sim-b').forEach(b => b.addEventListener('pointerdown', e => {
        e.preventDefault(); const g2 = root._gs, c = +b.dataset.c;
        if (!g2 || g2.lost || !g2.started || g2.turn !== root._v.me || root._playing) return;
        simLight(root, c); root._skipFn = g2.fn + 1; root._v.act({ k: 'tap', c, pid: g2.pid });
      }));
    }
    root._v = v;
    const len = root.querySelector('#simLen'); if (len) { const n = String(gs.seq.length); if (len.textContent !== n) { len.textContent = n; len.classList.remove('pop'); void len.offsetWidth; len.classList.add('pop'); } }
    const end = root.querySelector('#simEnd'), tl = root.querySelector('#simTurn');
    if (!gs.started) {
      tl.innerHTML = v.local ? `${N(v, gs.turn)} başlıyor.` : gs.turn === v.me ? 'Sen başlıyorsun.' : `${N(v, gs.turn)} başlıyor.`;
      end.innerHTML = '<p class="muted sm center-t">Başlayan bir renge dokunur. Sonra herkes önceki sırayı aynen tekrarlar ve sonuna bir renk ekler.</p><div class="center"><button class="btn pri big" data-start>Başla</button></div>';
      end.querySelector('[data-start]').onclick = () => v.act({ k: 'start' });
    } else if (gs.lost) {
      tl.innerHTML = '';
      end.innerHTML = `${finalCard(v, other(gs.lost), { w: `Zincir ${gs.seq.length} renge ulaştı`, l: esc(gs.why) })}<div class="center"><button class="btn pri" data-again>Yeniden oyna</button></div>`;
      end.querySelector('[data-again]').onclick = () => v.act({ k: 'again' });
    } else {
      end.innerHTML = '';
      const need = gs.pos < gs.seq.length;
      const who = v.local ? `${esc(loc(v.name(gs.turn)))}` : '';
      tl.className = 'turn ' + (my ? 'mine' : '');
      tl.innerHTML = v.local ? `Sıra ${who}: ${need ? `sırayı tekrarla (${gs.pos}/${gs.seq.length})` : 'yeni bir renk ekle!'}`
        : my ? (need ? `Sırayı tekrarla: <b>${gs.pos}/${gs.seq.length}</b>` : 'Şimdi yeni bir renk ekle!') : `${N(v, gs.turn)} ${need ? `tekrarlıyor (${gs.pos}/${gs.seq.length})` : 'yeni renk ekliyor'}…`;
    }
    root.querySelector('.sim').classList.toggle('off', !my || !gs.started || !!gs.lost);
    // sıra doğru tekrarlandı: herkese "Doğru!" göster, sonra renk ekleme adımı
    if (gs.okN && root._okN !== gs.okN) {
      root._okN = gs.okN;
      if (!gs.lost) {
        const ok = root.querySelector('#simOk'), sm = root.querySelector('.sim');
        ok.innerHTML = `✓ ${my || v.local ? 'Doğru bildin!' : `${N(v, gs.turn)} doğru bildi!`} <span>${my || v.local ? 'Şimdi yeni bir renk ekle' : 'Şimdi yeni renk ekliyor'}</span>`;
        ok.classList.remove('show'); void ok.offsetWidth; ok.classList.add('show');
        sm.classList.remove('good'); void sm.offsetWidth; sm.classList.add('good');
        setTimeout(() => { tone(660, 120); setTimeout(() => tone(880, 160), 120); }, 250);
        clearTimeout(root._okT); root._okT = setTimeout(() => { ok.classList.remove('show'); sm.classList.remove('good'); }, 2200);
      }
    }
    if (root._pidShown !== gs.pid) { const ok = root.querySelector('#simOk'); if (ok) ok.classList.remove('show'); }
    // yeni sıra geldiğinde (pid değişince) tüm zincir herkese bir kez oynatılır
    // rengi az önce ekleyen kişiye (kendi dokunuşunu zaten gördü) ve tek renklik zincirde tekrar oynatılmaz: aynı renk iki kez yanmasın
    if (gs.started && !gs.lost && gs.seq.length && root._pidShown !== gs.pid) {
      root._pidShown = gs.pid;
      const justAdded = !v.local && gs.turn !== v.me;
      if (!justAdded && !(v.local && gs.seq.length === 1)) simPlay(root, gs.seq.slice());
    }
    // karşı tarafın dokunuşlarını canlı göster
    if (gs.flash && root._fn !== gs.fn) { root._fn = gs.fn; if (root._skipFn !== gs.fn && !root._playing) simLight(root, gs.flash.c); }
    clearInterval(root._tm); const t = root.querySelector('#simT');
    const upd = () => { if (!root.isConnected) return clearInterval(root._tm); const g2 = root._gs; if (!g2 || !g2.started || g2.lost || root._playing) { t.innerHTML = ''; return; } const left = Math.max(0, Math.min(SIM_TAP_MS, g2.dead - v.now())); t.innerHTML = `<span class="ring sm" style="--p:${(left / SIM_TAP_MS).toFixed(3)}"><b>${Math.ceil(left / 1000)}</b></span>`; t.classList.toggle('low', left < 3000); };
    upd(); root._tm = setInterval(upd, 250);
  }
};
function simLight(root, c) {
  const b = root.querySelector(`.sim-b[data-c="${c}"]`); if (!b) return;
  b.classList.remove('lit'); void b.offsetWidth; b.classList.add('lit'); tone(SIM_TONE[c], 240);
  clearTimeout(b._t); b._t = setTimeout(() => b.classList.remove('lit'), 260);
}
function simPlay(root, seq) {
  const step = simStep(seq.length); root._playing = true; root.querySelector('.sim')?.classList.add('playing');
  const tl = root.querySelector('#simTurn'); const old = tl ? tl.innerHTML : '';
  if (tl) tl.innerHTML = '👀 Sırayı izle…';
  clearTimeout(root._pt); let i = 0;
  const go = () => {
    if (!root.isConnected) return;
    if (i >= seq.length) { root._playing = false; root.querySelector('.sim')?.classList.remove('playing'); if (tl && tl.innerHTML.includes('izle')) tl.innerHTML = old; simon.view(root, root._gs, root._v); return; }
    simLight(root, seq[i++]); root._pt = setTimeout(go, step);
  };
  root._pt = setTimeout(go, 900);   // dokunuştan sonra kısa bir ara: tekrar oynatma ayrı görünsün
}

// ======================= TAM ZAMANINDA =======================
const TZ_WIN = 5, TZ_MIN = 1000, TZ_MAX = 20000;
const tzTarget = prev => { let t; let k = 0; do { t = Math.round((TZ_MIN + Math.random() * (TZ_MAX - TZ_MIN)) / 10) * 10; k++; } while (k < 30 && prev.some(p => Math.abs(p - t) < 1800)); return t; };
const offTxt = d => d === 0 ? 'tam isabet!' : `${sec(Math.abs(d))} sn ${d < 0 ? 'erken' : 'geç'}`;
const timer = {
  id: 'timer', name: 'Tam Zamanında', desc: 'Ekranda bir süre çıkar, örneğin 7,43 saniye. Sayaç gizli; tam o anda durdurmaya çalış. 5 turu alan kazanır.',
  init: () => { const t = tzTarget([]); return { round: 1, target: t, prev: [t], res: { h: null, g: null }, pts: { h: 0, g: 0 }, last: null, show: false, done: null }; },
  seat: gs => gs.done || gs.show ? null : gs.res.h == null ? 'h' : gs.res.g == null ? 'g' : null, secret: gs => !gs.show,
  reduce(gs, a, who, ctx) {
    if (a.k === 'time' && !gs.done && !gs.show && gs.res[who] == null && a.r === gs.round) {
      gs.res[who] = Math.max(0, Math.min(120000, Math.round(+a.t || 0)));
      if (gs.res.h != null && gs.res.g != null) {
        const dh = Math.abs(gs.res.h - gs.target), dg = Math.abs(gs.res.g - gs.target);
        const w = dh === dg ? null : dh < dg ? 'h' : 'g';
        if (w) gs.pts[w]++;
        gs.last = { target: gs.target, res: { ...gs.res }, w, round: gs.round }; gs.show = true;
        gs.hist = (gs.hist || []).concat({ r: gs.round, t: gs.target, h: gs.res.h, g: gs.res.g, w });   // tur tur sonuçlar
        for (const p of ['h', 'g']) if (Math.abs(gs.res[p] - gs.target) <= 50) ctx.cheer(p, 'Tam isabet!');
        if (w && gs.pts[w] >= TZ_WIN) { gs.done = w; ctx.award(w, 1, 'Zamanlama galibiyeti'); ctx.win(w); }
      }
    }
    else if (a.k === 'next' && gs.show && !gs.done) { gs.show = false; gs.round++; gs.target = tzTarget(gs.prev); gs.prev = gs.prev.concat(gs.target).slice(-4); gs.res = { h: null, g: null }; }
    else if (a.k === 'again' && gs.done) return timer.init();
    return gs;
  },
  view(root, gs, v) {
    const L = gs.last, me = v.me;
    const run = root._run && root._run.round === gs.round && root._run.who === me && !gs.show && gs.res[me] == null ? root._run : null;
    const key = [gs.round, gs.show, gs.done, gs.res.h, gs.res.g, me, !!run].join('|');
    if (root._k === key) return; root._k = key;
    const head = scoreRow(v, gs.pts, `ilk ${TZ_WIN} turu alan kazanır`);
    // geçmiş turlar: partner hızlıca "sonraki tur" dese de kim ne kadar şaştı görülsün
    const hist = (gs.hist || []).slice().reverse();
    const hp = v.local ? 'h' : me, op = other(hp);
    const cellT = (rw, p) => { const d = rw[p] - rw.t; return `<span class="${rw.w === p ? 'tzh-w' : ''}">${d === 0 ? 'tam!' : `${d < 0 ? '−' : '+'}${sec(Math.abs(d))}`}</span>`; };
    const histHTML = hist.length ? `<div class="tz-hist"><div class="tzh-r tzh-head"><span>Tur</span><span>Hedef sn</span><span class="nm">${v.local ? esc(v.name(hp)) : "Sen"}</span><span class="nm">${esc(v.name(op))}</span></div>
      ${hist.map(rw => `<div class="tzh-r"><span>${rw.r}.</span><span>${sec(rw.t)}</span>${cellT(rw, hp)}${cellT(rw, op)}</div>`).join('')}<p class="tzh-note">− erken durdu · + geç durdu (saniye) · 🏆 turu alan</p></div>` : '';
    if (gs.show && L) {
      const w = L.w, l = w && other(w), tgt = `<p class="rc-tgt">Hedef: <b>${sec(L.target)} sn</b></p>`;
      const sub = p => `${sec(L.res[p])} sn · ${offTxt(L.res[p] - L.target)}`;
      if (gs.done) { root.innerHTML = `${head}${tgt}${finalCard(v, gs.done, { w: `${gs.pts[gs.done]} – ${gs.pts[other(gs.done)]}` })}<div class="center"><button class="btn pri" data-again>Yeniden oyna</button></div>${histHTML}`; root.querySelector('[data-again]').onclick = () => v.act({ k: 'again' }); return; }
      root.innerHTML = `${head}${tgt}${w ? roundCard(v, w, { w: sub(w), l: sub(l) }) : roundCard(v, null, { d: `İkiniz de ${sec(Math.abs(L.res.h - L.target))} sn uzaktaydınız.` })}
        <div class="center"><button class="btn pri big" data-next>${gs.round + 1}. tura başla</button></div>${histHTML}`;
      root.querySelector('[data-next]').onclick = () => v.act({ k: 'next' });
      return;
    }
    const mineDone = gs.res[me] != null;
    root.innerHTML = `${head}
      <div class="tz-target"><small>${gs.round}. tur · hedef süre</small><b>${sec(gs.target)}<i> sn</i></b></div>
      ${mineDone ? `<p class="turn">${v.local ? '' : `Süren kaydedildi. ${N(v, v.other)} bekleniyor…`}</p>` :
        `<div class="center"><button class="tz-btn ${run ? 'run' : ''}" data-tz>${run ? '<b>DUR</b><small>içinden say…</small>' : '<b>BAŞLA</b><small>sonra tam zamanında durdur</small>'}</button></div>
         <p class="muted sm center-t">${v.local ? `Sıra ${esc(loc(v.name(me)))}. ` : ''}Sayaç gizli; ${sec(gs.target)} saniye geçtiğini düşündüğün anda dur.</p>`}${run ? '' : histHTML}`;
    const b = root.querySelector('[data-tz]');
    if (b) b.addEventListener('pointerdown', e => {
      e.preventDefault();
      if (!root._run || root._run.round !== gs.round || root._run.who !== me) { root._run = { round: gs.round, who: me, t0: performance.now() }; vib(15); root._k = ''; timer.view(root, gs, v); }
      else { const t = performance.now() - root._run.t0; root._run = null; vib(25); v.act(v.local ? { k: 'time', t, r: gs.round, as: me } : { k: 'time', t, r: gs.round }); }
    });
  }
};

// ======================= TAHMİN USTASI =======================
const TU_WIN = 5;
const tuPick = used => { let p = TAHMIN.map((_, i) => i).filter(i => !used.includes(i)); if (!p.length) p = TAHMIN.map((_, i) => i); return p[rnd(p.length)]; };
// "6.000" binlik, "9,58" ya da "9.58" ondalık kabul edilir
function parseGuess(s) {
  s = String(s).trim().replace(/\s/g, '');
  if (!s) return NaN;
  if (s.includes(',') && s.includes('.')) s = s.replace(/\./g, '').replace(',', '.');
  else if (s.includes(',')) s = s.replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  return /^-?\d+(\.\d+)?$/.test(s) ? parseFloat(s) : NaN;
}
const tuNum = n => fmtNum(n, 3);
const guess = {
  id: 'guess', name: 'Tahmin Ustası', desc: 'Sayısal bir soru gelir; ikiniz de gizlice tahmin yazın. Gerçeğe en yakın olan turu alır, 5 turu alan kazanır.',
  init: (used = []) => { const q = tuPick(used); return { q, used: used.concat(q).slice(-180), res: { h: null, g: null }, pts: { h: 0, g: 0 }, last: null, round: 1, show: false, done: null }; },
  seat: gs => gs.done || gs.show ? null : gs.res.h == null ? 'h' : gs.res.g == null ? 'g' : null, secret: gs => !gs.show,
  reduce(gs, a, who, ctx) {
    if (a.k === 'est' && !gs.done && !gs.show && gs.res[who] == null && a.r === gs.round) {
      const n = parseGuess(a.n); if (!isFinite(n) || n < 0 || n > 1e12) return gs;
      gs.res[who] = n;
      if (gs.res.h != null && gs.res.g != null) {
        const ans = TAHMIN[gs.q][1], dh = Math.abs(gs.res.h - ans), dg = Math.abs(gs.res.g - ans);
        const w = dh === dg ? null : dh < dg ? 'h' : 'g';
        if (w) gs.pts[w]++;
        gs.last = { q: gs.q, res: { ...gs.res }, w, round: gs.round }; gs.show = true;
        for (const p of ['h', 'g']) if (Math.abs(gs.res[p] - ans) <= Math.abs(ans) * 0.05) ctx.cheer(p, 'Tam isabet!');
        if (w && gs.pts[w] >= TU_WIN) { gs.done = w; ctx.award(w, 1, 'Tahmin galibiyeti'); ctx.win(w); }
      }
    }
    else if (a.k === 'next' && gs.show && !gs.done) { gs.show = false; gs.round++; gs.q = tuPick(gs.used); gs.used = gs.used.concat(gs.q).slice(-90); gs.res = { h: null, g: null }; }
    else if (a.k === 'again' && gs.done) return guess.init(gs.used);
    return gs;
  },
  view(root, gs, v) {
    const me = v.me, L = gs.last, key = [gs.round, gs.show, gs.done, gs.res.h, gs.res.g, me].join('|');
    if (root._k === key) return; root._k = key;
    const unit = u => u && u !== '.' ? ` ${esc(u)}` : '';
    const head = scoreRow(v, gs.pts, `ilk ${TU_WIN} turu alan kazanır`);
    if (gs.show && L) {
      const [q, ans, u, note] = TAHMIN[L.q], w = L.w, l = w && other(w);
      const sub = p => `tahmin ${tuNum(L.res[p])}${unit(u)}`;
      const top = `<div class="tu-card"><p class="tu-q sm">${esc(q)}</p><div class="tu-ans"><small>Doğru cevap</small><b>${tuNum(ans)}${unit(u)}</b></div>${note ? `<p class="tu-note">💡 ${esc(note)}</p>` : ''}</div>`;
      if (gs.done) { root.innerHTML = `${head}${top}${finalCard(v, gs.done, { w: `${gs.pts[gs.done]} – ${gs.pts[other(gs.done)]}` })}<div class="center"><button class="btn pri" data-again>Yeni oyun</button></div>`; root.querySelector('[data-again]').onclick = () => v.act({ k: 'again' }); return; }
      root.innerHTML = `${head}${top}${w ? roundCard(v, w, { w: sub(w), l: sub(l) }) : roundCard(v, null, { d: 'İkiniz de aynı uzaklıktaydınız.' })}
        <div class="center"><button class="btn pri big" data-next>${gs.round + 1}. soruya geç</button></div>`;
      root.querySelector('[data-next]').onclick = () => v.act({ k: 'next' });
      return;
    }
    const [q, , u] = TAHMIN[gs.q], mineDone = gs.res[me] != null;
    root.innerHTML = `${head}
      <div class="tu-card enter"><small>${gs.round}. soru</small><p class="tu-q">${esc(q)}</p></div>
      ${mineDone ? `<p class="turn">${v.local ? '' : `Tahminin kaydedildi. ${N(v, v.other)} bekleniyor…`}</p>` :
        `<form class="tu-f"><label class="vh" for="tuIn">Tahminin</label><div class="tu-in"><input id="tuIn" inputmode="decimal" autocomplete="off" maxlength="18" placeholder="Tahminin">${u && u !== '.' ? `<span>${esc(u)}</span>` : ''}</div><button class="btn pri">Gönder</button></form>
         <p class="muted sm center-t" id="tuPrev">${v.local ? `Sıra ${esc(loc(v.name(me)))}. ` : ''}Tahminini yaz; cevaplar ikiniz de yazınca açılır.</p>`}`;
    const f = root.querySelector('form');
    if (f) {
      const i = f.querySelector('input'), pv = root.querySelector('#tuPrev');
      i.oninput = () => { const n = parseGuess(i.value); pv.textContent = i.value.trim() ? (isFinite(n) ? `= ${tuNum(n)}${u && u !== '.' ? ' ' + u : ''}` : 'Sadece sayı yazabilirsin.') : 'Tahminini yaz; cevaplar ikiniz de yazınca açılır.'; };
      f.onsubmit = e => { e.preventDefault(); const n = parseGuess(i.value); if (!isFinite(n)) { pv.textContent = 'Geçerli bir sayı yaz (örnek: 6000 ya da 9,58).'; i.focus(); return; } v.act(v.local ? { k: 'est', n: i.value, r: gs.round, as: me } : { k: 'est', n: i.value, r: gs.round }); };
      if (!v.local) i.focus({ preventScroll: true });
    }
  }
};

export const GAMES2 = [tug, simon, timer, emoji, guess];
export const RULES2 = [
  ['Halat Çekme', 'her turda mendili kendi tarafına çeken turu alır; 5 turu ilk alan 1 puan alır'],
  ['Hafıza Zinciri, Tam Zamanında, Tahmin Ustası', 'maçı kazanana 1 puan'],
  ['Emoji Bilmece', '10 bulmacanın sonunda önde olan 1 puan alır (oyun içinde: bilen 1, ilk bilen +1)']
];
