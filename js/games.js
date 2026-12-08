// Oyunlar. Durum (gs) yalnızca oda sahibinde (host) değiştirilir: reduce(gs, a, who, ctx).
// ctx: {award(who,n,etiket), win(who), draw(), cheer(who,metin), badge(who,id), names, now()}
// view(root, gs, v) arayüzü çizer; v: {me, other, name(w), act(a), send, now, local}
// seat(gs): tek telefonda sıradaki oyuncu; secret(gs): seçimler gizli mi (telefon el değiştirirken perde)
import { WORDS, WORDS_BY, LEVELS, ABOUT, ABOUT_CATS, WYR, WYR_CATS } from './data.js';
import { loc, gen, acc } from './tr.js';
import { loadDict, inDict } from './dict.js';
import { GAMES2, RULES2 } from './games2.js';
loadDict();

// Rozetler: oyun içinde kazanılır, cihazda kalıcı saklanır.
export const BADGES = {
  ilk: { ad: 'İlk zafer', ac: 'Herhangi bir oyunu kazan', i: '🏅' },
  seri3: { ad: 'Durdurulamaz', ac: 'Üst üste 3 oyun kazan', i: '🔥' },
  simsek: { ad: 'Şimşek tahmin', ac: 'Çiz & Tahmin\'de 10 saniyede bil', i: '⚡' },
  ressam: { ad: 'Usta ressam', ac: 'Çizimin 15 saniyede bilinsin', i: '🎨' },
  zincir: { ad: 'Zincir ustası', ac: '15 kelimelik bir zincir kurun', i: '🔗' },
  ruhesi: { ad: 'Ruh eşi', ac: 'En az 10 soruda %90 tanı', i: '💞' },
  aynikafa: { ad: 'Aynı kafa', ac: 'Hangisini Seçerdin\'de 5 kez üst üste aynı seçim', i: '🧠' },
  temiz: { ad: 'Temiz iş', ac: 'Taş Kağıt Makas\'ı 3-0 kazan', i: '✂️' },
  yuz: { ad: 'Yüzlük', ac: 'Toplam 100 puana ulaş', i: '💯' },
  bin: { ad: 'Efsane', ac: 'Toplam 500 puana ulaş', i: '👑' }
};
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const other = w => w === 'h' ? 'g' : 'h';
const trLow = s => String(s).toLocaleLowerCase('tr-TR').trim().replace(/\s+/g, ' ');
const N = (v, w) => `<span class="nm c${w}">${esc(v.name(w))}</span>`;
const you = (v, w) => !v.local && w === v.me;
// Sonuç satırları
const WIN = (v, w) => you(v, w) ? 'Kazandın!' : `${N(v, w)} kazandı!`;
const LOSE = v => `<span class="sub">Bir dahaki sefere! Rövanş ister misin?</span>`;
const turnLine = (v, turn, extra = '') => `<p class="turn ${turn === v.me ? 'mine' : ''}" data-turn="${turn}">${v.local ? `Sıra ${esc(loc(v.name(turn)))}${extra}` : turn === v.me ? `Sıra sende${extra}` : `${N(v, turn)} oynuyor…`}</p>`;
const result = (v, gs, w) => w ? `<p class="turn big ${w === v.me || v.local ? 'mine' : 'lost'}">${WIN(v, w)}${!v.local && w !== v.me ? LOSE(v) : ''}</p>` : `<p class="turn big">Berabere!<span class="sub">Kimse kaybetmedi, bir tur daha?</span></p>`;

// ---------------- XOX ----------------
const L3 = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const MARK = { h: '<svg viewBox="0 0 40 40" class="mk"><path d="M10 10L30 30M30 10L10 30"/></svg>', g: '<svg viewBox="0 0 40 40" class="mk"><circle cx="20" cy="20" r="11"/></svg>' };
const xox = {
  id: 'xox', name: 'XOX', desc: 'Klasik üçte üç: üç işaretini bir sıraya ilk dizen kazanır.',
  init: () => ({ b: Array(9).fill(''), turn: 'h', first: 'h', win: null, line: null, draw: false, last: -1 }),
  seat: gs => gs.win || gs.draw ? null : gs.turn,
  reduce(gs, a, who, ctx) {
    if (a.k === 'move') {
      if (gs.win || gs.draw || gs.turn !== who || gs.b[a.i] || !(a.i >= 0 && a.i < 9)) return gs;
      gs.b[a.i] = who; gs.last = a.i;
      const l = L3.find(l => l.every(i => gs.b[i] === who));
      if (l) { gs.win = who; gs.line = l; ctx.award(who, 1, 'Galibiyet'); ctx.win(who); }
      else if (gs.b.every(x => x)) { gs.draw = true; ctx.draw(); }
      else gs.turn = other(who);
    }
    if (a.k === 'again' && (gs.win || gs.draw)) { const f = other(gs.first); return { ...xox.init(), turn: f, first: f }; }
    return gs;
  },
  view(root, gs, v) {
    const sym = w => w === 'h' ? 'X' : 'O';
    const line = gs.line ? lineCoords(gs.line) : null;
    root.innerHTML = `${gs.win || gs.draw ? result(v, gs, gs.win) : turnLine(v, gs.turn, ` <span class="sym c${v.local ? gs.turn : v.me}">${sym(v.local ? gs.turn : v.me)}</span>`)}
     <div class="xox-wrap"><div class="xox">${gs.b.map((c, i) => `<button class="cell ${c ? 'p' + c : ''} ${gs.line && gs.line.includes(i) ? 'wl' : ''} ${i === gs.last ? 'pop' : ''}" style="--i:${gs.line ? gs.line.indexOf(i) : 0}" data-i="${i}" aria-label="Kare ${i + 1}${c ? ', ' + sym(c) : ''}" ${c || gs.win || gs.draw || gs.turn !== v.me ? 'disabled' : ''}>${c ? MARK[c] : ''}</button>`).join('')}</div>
     ${line ? `<svg class="strike" viewBox="0 0 300 300" aria-hidden="true"><line x1="${line[0]}" y1="${line[1]}" x2="${line[2]}" y2="${line[3]}"/></svg>` : ''}</div>
     ${gs.win || gs.draw ? '<div class="center"><button class="btn pri" data-again>Yeni tur</button></div>' : ''}`;
    root.querySelectorAll('.cell').forEach(b => b.onclick = () => v.act({ k: 'move', i: +b.dataset.i }));
    const ag = root.querySelector('[data-again]'); if (ag) ag.onclick = () => v.act({ k: 'again' });
  }
};
function lineCoords(l) { const c = i => [50 + (i % 3) * 100, 50 + Math.floor(i / 3) * 100]; const [a, b] = [c(l[0]), c(l[2])]; const dx = Math.sign(b[0] - a[0]) * 30, dy = Math.sign(b[1] - a[1]) * 30; return [a[0] - dx, a[1] - dy, b[0] + dx, b[1] + dy]; }

// ---------------- DÖRT BAĞLANTI ----------------
const C = 7, R = 6;
function c4win(b, r, c, w) { const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]]; for (const [dr, dc] of dirs) { const cells = [[r, c]]; for (const s of [1, -1]) { let rr = r + dr * s, cc = c + dc * s; while (rr >= 0 && rr < R && cc >= 0 && cc < C && b[rr * C + cc] === w) { cells.push([rr, cc]); rr += dr * s; cc += dc * s; } } if (cells.length >= 4) return cells.map(([a, b2]) => a * C + b2); } return null; }
const c4 = {
  id: 'c4', name: 'Dört Bağlantı', desc: 'Taşları sütunlara bırak; dördünü yan yana, üst üste ya da çapraz dizen kazanır.',
  init: () => ({ b: Array(C * R).fill(''), turn: 'h', first: 'h', win: null, line: null, draw: false, last: -1 }),
  seat: gs => gs.win || gs.draw ? null : gs.turn,
  reduce(gs, a, who, ctx) {
    if (a.k === 'drop') {
      if (gs.win || gs.draw || gs.turn !== who || !(a.c >= 0 && a.c < C)) return gs;
      let r = -1; for (let rr = R - 1; rr >= 0; rr--) if (!gs.b[rr * C + a.c]) { r = rr; break; }
      if (r < 0) return gs;
      gs.b[r * C + a.c] = who; gs.last = r * C + a.c;
      const l = c4win(gs.b, r, a.c, who);
      if (l) { gs.win = who; gs.line = l; ctx.award(who, 1, 'Galibiyet'); ctx.win(who); }
      else if (gs.b.every(x => x)) { gs.draw = true; ctx.draw(); }
      else gs.turn = other(who);
    }
    if (a.k === 'again' && (gs.win || gs.draw)) { const f = other(gs.first); return { ...c4.init(), turn: f, first: f }; }
    return gs;
  },
  view(root, gs, v) {
    const my = !gs.win && !gs.draw && gs.turn === v.me;
    root.innerHTML = `${gs.win || gs.draw ? result(v, gs, gs.win) : turnLine(v, gs.turn, '')}
     <div class="c4-legend"><span><i class="disc ph"></i>${N(v, 'h')}</span><span><i class="disc pg"></i>${N(v, 'g')}</span></div>
     <div class="c4 ${my ? 'live' : ''}">${Array.from({ length: C }, (_, c) => `<button class="col" data-c="${c}" aria-label="Sütun ${c + 1}" ${my && !gs.b[c] ? '' : 'disabled'}>${Array.from({ length: R }, (_, r) => { const x = gs.b[r * C + c]; return `<i class="slot ${x ? 'p' + x : ''} ${gs.line && gs.line.includes(r * C + c) ? 'wl' : ''} ${gs.last === r * C + c ? 'last' : ''}" style="--r:${r + 1}"></i>`; }).join('')}</button>`).join('')}</div>
     ${gs.win || gs.draw ? '<div class="center"><button class="btn pri" data-again>Yeni tur</button></div>' : ''}`;
    root.querySelectorAll('.col').forEach(b => b.onclick = () => v.act({ k: 'drop', c: +b.dataset.c }));
    const ag = root.querySelector('[data-again]'); if (ag) ag.onclick = () => v.act({ k: 'again' });
  }
};

// ---------------- TAŞ KAĞIT MAKAS ----------------
const RPS = { tas: 'Taş', kagit: 'Kağıt', makas: 'Makas' }, BEATS = { tas: 'makas', kagit: 'tas', makas: 'kagit' };
const RPS_SVG = { tas: '<circle cx="24" cy="26" r="15"/><path d="M14 22c4-3 8-3 10 0m-2 8c3 2 7 2 10-1"/>', kagit: '<rect x="11" y="7" width="26" height="34" rx="3"/><path d="M17 16h14M17 22h14M17 28h10"/>', makas: '<circle cx="15" cy="34" r="6"/><circle cx="33" cy="34" r="6"/><path d="M19 30L34 8M29 30L14 8"/>' };
const ico = k => `<svg viewBox="0 0 48 48" class="rps-i" aria-hidden="true">${RPS_SVG[k]}</svg>`;
const rps = {
  id: 'rps', name: 'Taş Kağıt Makas', desc: 'İkiniz aynı anda gizlice seçin. İlk 3 eli alan maçı kazanır.',
  init: () => ({ pick: { h: null, g: null }, wins: { h: 0, g: 0 }, last: null, round: 1, done: null }),
  seat: gs => gs.done || (gs.last && !gs.ack) ? null : !gs.pick.h ? 'h' : !gs.pick.g ? 'g' : null, secret: () => true,
  reduce(gs, a, who, ctx) {
    if (a.k === 'pick' && !gs.done && !gs.pick[who] && RPS[a.v]) {
      gs.pick[who] = a.v;
      if (gs.pick.h && gs.pick.g) {
        const h = gs.pick.h, g = gs.pick.g, w = h === g ? null : BEATS[h] === g ? 'h' : 'g';
        if (w) gs.wins[w]++;
        gs.last = { h, g, w }; gs.ack = false; gs.pick = { h: null, g: null }; gs.round++;
        if (gs.wins.h >= 3 || gs.wins.g >= 3) {
          gs.done = gs.wins.h >= 3 ? 'h' : 'g';
          ctx.award(gs.done, 1, 'Maç galibiyeti');
          if (gs.wins[other(gs.done)] === 0) ctx.badge(gs.done, 'temiz');
          ctx.win(gs.done);
        }
      }
    }
    if (a.k === 'ack') gs.ack = true;
    if (a.k === 'again' && gs.done) return rps.init();
    return gs;
  },
  view(root, gs, v) {
    const L = gs.last, o = v.other, anim = root._rpsR !== gs.round && L;
    root.innerHTML = `<div class="score-row"><span>${v.local ? N(v, v.me) : 'Sen'} <b class="c${v.me}">${gs.wins[v.me]}</b></span><span class="muted sm mid">ilk 3 eli alan kazanır</span><span><b class="c${o}">${gs.wins[o]}</b> ${N(v, o)}</span></div>
     ${L ? `<div class="rps-show ${anim ? 'anim' : ''}"><div><span class="fist">${ico('tas')}</span><span class="real">${ico(L[v.me])}</span><small>${v.local ? N(v, v.me) : 'Sen'}</small></div>
       <b class="rres">${L.w ? (you(v, L.w) ? 'Bu el senin!' : `Bu el ${esc(gen(String(v.name(L.w)).trim().split(/\s+/)[0]))}`) : 'Berabere'}</b>
       <div><span class="fist">${ico('tas')}</span><span class="real">${ico(L[o])}</span><small>${N(v, o)}</small></div>
       ${anim ? '<p class="say" aria-hidden="true"><span>Taş</span><span>Kağıt</span><span>Makas!</span></p>' : ''}</div>` : ''}
     ${gs.done ? `${result(v, gs, gs.done)}<div class="center"><button class="btn pri" data-again>Yeniden oyna</button></div>` :
        v.local && L && !gs.ack ? `<div class="center"><button class="btn pri" data-ack>Sonraki el</button></div>` :
          `<p class="turn">${gs.pick[v.me] ? 'Seçimin yapıldı. ' + (gs.pick[o] ? '' : `${N(v, o)} bekleniyor…`) : (gs.pick[o] ? `${N(v, o)} seçti, sıra sende!` : 'Seçimini yap')}</p>
      <div class="rps">${Object.keys(RPS).map(k => `<button class="rps-b ${gs.pick[v.me] === k ? 'on' : ''}" data-v="${k}" ${gs.pick[v.me] ? 'disabled' : ''}>${ico(k)}<span>${RPS[k]}</span></button>`).join('')}</div>`}`;
    root._rpsR = gs.round;
    const ak = root.querySelector('[data-ack]'); if (ak) ak.onclick = () => v.act({ k: 'ack' });
    root.querySelectorAll('.rps-b').forEach(b => b.onclick = () => v.act({ k: 'pick', v: b.dataset.v }));
    const ag = root.querySelector('[data-again]'); if (ag) ag.onclick = () => v.act({ k: 'again' });
  }
};

// ---------------- ÇİZ & TAHMİN ----------------
const DRAW_MS = 80000, FAST_MS = 20000;
// Puan: kelimenin zorluğu kadar (kolay 1, orta 2, zor 3) hem tahmin edene hem çizene. İlk 20 sn'de bilinirse tahmin edene +1 hız bonusu.
const HINT_AT = [40000, 20000];                         // 40 sn kala ilk harf, 20 sn kala bir harf daha
const hintsOpen = (gs, now) => HINT_AT.filter(t => gs.endsAt - now <= t).length;
const mask = (w, open = []) => w.split('').map((c, i) => c === ' ' ? '  ' : open.includes(i) ? c.toLocaleUpperCase('tr-TR') : '_').join(' ');
const lev = (a, b) => { if (Math.abs(a.length - b.length) > 1) return 9; const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; };
const plain = s => trLow(s).replace(/[çğıöşüâîû]/g, c => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' }[c]));
const levelOf = w => WORDS_BY.zor.includes(w) ? 'zor' : WORDS_BY.orta.includes(w) ? 'orta' : 'kolay';
const pickOne = (arr, used) => { const pool = arr.filter(w => !used.includes(w)); const src = pool.length ? pool : arr; return src[Math.floor(Math.random() * src.length)]; };
const drawChoices = (used = []) => ['kolay', 'orta', 'zor'].map(l => pickOne(WORDS_BY[l], used));
const pickHints = w => { const idx = w.split('').map((c, i) => c === ' ' ? -1 : i).filter(i => i > 0); return [0, idx.length ? idx[Math.floor(Math.random() * idx.length)] : 0]; };
const draw = {
  id: 'draw', name: 'Çiz & Tahmin', desc: 'Biri çizer, diğeri tahmin eder. Bilinirse ikiniz de puan alırsınız.',
  init: () => ({ phase: 'choose', drawer: 'h', choices: drawChoices(), word: null, lv: 'kolay', endsAt: 0, guesses: [], round: 1, used: [], result: null, hints: [0, 0], gain: null, best: null }),
  seat: gs => gs.phase === 'choose' ? gs.drawer : gs.phase === 'draw' ? other(gs.drawer) : null, secret: gs => gs.phase === 'choose',
  reduce(gs, a, who, ctx) {
    const g = other(gs.drawer);
    if (a.k === 'choose' && gs.phase === 'choose' && who === gs.drawer && gs.choices.includes(a.w)) {
      gs.word = a.w; gs.lv = levelOf(a.w); gs.phase = 'draw'; gs.endsAt = ctx.now() + DRAW_MS; gs.guesses = []; gs.used.push(a.w); gs.hints = pickHints(a.w); gs.gain = null;
    } else if (a.k === 'guess' && gs.phase === 'draw' && who === g) {
      const t = String(a.text || '').slice(0, 40); if (!t.trim()) return gs;
      const ok = trLow(t) === trLow(gs.word) || plain(t) === plain(gs.word);
      const near = !ok && gs.word.length >= 3 && lev(plain(t), plain(gs.word)) <= 1;
      gs.guesses.push({ t, ok, near }); gs.guesses = gs.guesses.slice(-8);
      if (ok) {
        const left = Math.max(0, gs.endsAt - ctx.now()), used = DRAW_MS - left, secs = Math.max(1, Math.round(used / 1000)), base = LEVELS[gs.lv].k, fast = used <= FAST_MS ? 1 : 0;
        gs.phase = 'reveal'; gs.result = 'ok'; gs.gain = { g: base + fast, d: base, fast, secs, who: g };
        ctx.award(g, base, 'Doğru tahmin'); if (fast) ctx.award(g, 1, 'Hız bonusu'); ctx.award(gs.drawer, base, 'Güzel çizim');
        ctx.cheer(g, 'Bildin!');
        if (secs <= 10) ctx.badge(g, 'simsek'); if (secs <= 15) ctx.badge(gs.drawer, 'ressam');
        if (!gs.best || secs < gs.best.secs) { gs.best = { secs, who: g, word: gs.word }; gs.gain.record = true; }
      }
    } else if (a.k === 'giveup' && gs.phase === 'draw') { gs.phase = 'reveal'; gs.result = 'pas'; }
    else if (a.k === 'tick' && gs.phase === 'draw' && ctx.now() > gs.endsAt) { gs.phase = 'reveal'; gs.result = 'sure'; }
    else if (a.k === 'next' && gs.phase === 'reveal') { gs.drawer = g; gs.phase = 'choose'; gs.round++; gs.word = null; gs.guesses = []; gs.result = null; gs.gain = null; gs.choices = drawChoices(gs.used); }
    return gs;
  },
  tick: (gs, now) => gs.phase === 'draw' && now > gs.endsAt,
  view(root, gs, v) {
    const me = v.me, drawer = gs.drawer === me, guesser = other(gs.drawer);
    if (root.dataset.round !== String(gs.round) || !root.querySelector('canvas')) {
      root.dataset.round = gs.round;
      root.innerHTML = `<div class="draw-top"><div id="dInfo"></div><div class="timer" id="dTime"></div></div>
       <div class="canvas-wrap"><canvas id="cv" width="1000" height="1000" aria-label="Çizim alanı"></canvas><div class="cv-over" id="cvOver"></div></div>
       <div class="tools" id="dTools"></div><div id="dBottom"></div>`;
      setupCanvas(root, v);
    }
    const info = root.querySelector('#dInfo'), bottom = root.querySelector('#dBottom'), tools = root.querySelector('#dTools'), over = root.querySelector('#cvOver'), wrap = root.querySelector('.canvas-wrap');
    root._canDraw = (drawer || v.local) && gs.phase === 'draw';
    wrap.classList.toggle('okglow', gs.phase === 'reveal' && gs.result === 'ok');
    tools.innerHTML = root._canDraw ? `${['#1d1a2b', '#e5484d', '#f59e0b', '#2f9e6b', '#3b6fe0', '#a855f7'].map((c, i) => `<button class="sw ${(root._col || '#1d1a2b') === c ? 'on' : ''}" data-c="${c}" style="background:${c}" aria-label="Renk ${i + 1}"></button>`).join('')}<span class="tsep"></span><button class="btn sm ${root._w === 14 ? 'on' : ''}" data-w="14">Kalın</button><button class="btn sm ${root._w !== 14 ? 'on' : ''}" data-w="6">İnce</button><button class="btn sm" data-undo>↶ Geri al</button><button class="btn sm" data-clear>Temizle</button>` : '';
    tools.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { root._col = b.dataset.c; draw.view(root, gs, v); });
    tools.querySelectorAll('[data-w]').forEach(b => b.onclick = () => { root._w = +b.dataset.w; draw.view(root, gs, v); });
    const cl = tools.querySelector('[data-clear]'); if (cl) cl.onclick = () => { root._clear(); v.send('ink', { clear: true, r: gs.round }); };
    const un = tools.querySelector('[data-undo]'); if (un) un.onclick = () => { const id = root._mine && root._mine.pop(); if (id) { root._undo(id); v.send('ink', { undo: id, r: gs.round }); } };
    over.hidden = gs.phase === 'draw';
    const lvTag = l => `<span class="lvtag lv-${l}">${LEVELS[l].ad} · ${LEVELS[l].k} puan</span>`;
    if (gs.phase === 'choose') {
      info.innerHTML = `<b>Tur ${gs.round}</b> · çizen: ${N(v, gs.drawer)}`;
      over.innerHTML = drawer ? `<p class="ov-t">Çizeceğin kelimeyi seç</p><div class="wchoice">${gs.choices.map((w, i) => { const l = levelOf(w); return `<button class="wc lv-${l}" style="--i:${i}" data-w2="${esc(w)}"><b>${esc(w)}</b><small>${LEVELS[l].ad} · bilinirse ikinize ${LEVELS[l].k} puan</small></button>`; }).join('')}</div><p class="muted sm">Harf ya da yazı çizmek yok!</p>`
        : `<div class="pulse" aria-hidden="true"></div><p>${N(v, gs.drawer)} bir kelime seçiyor…</p>`;
      over.querySelectorAll('[data-w2]').forEach(b => b.onclick = () => v.act({ k: 'choose', w: b.dataset.w2 }));
      bottom.innerHTML = '';
    } else if (gs.phase === 'draw') {
      const lastG = gs.guesses[gs.guesses.length - 1];
      const maskHtml = `<span class="mask" id="dMask">${esc(mask(gs.word, gs.hints.slice(0, hintsOpen(gs, v.now()))))}</span>`;
      info.innerHTML = v.local ? `<button class="btn sm peek" id="peek">Kelimeyi gör (basılı tut)</button> ${maskHtml} ${lvTag(gs.lv)}`
        : drawer ? `Çiz: <b class="word">${esc(gs.word)}</b> ${lvTag(gs.lv)}` : `Tahmin et: ${maskHtml} <small class="muted">(${gs.word.replace(/ /g, '').length} harf)</small> ${lvTag(gs.lv)}`;
      const pk = info.querySelector('#peek'); if (pk) { const show = on => { pk.textContent = on ? gs.word : 'Kelimeyi gör (basılı tut)'; pk.classList.toggle('on', on); }; pk.onpointerdown = () => show(true); pk.onpointerup = pk.onpointerleave = pk.onpointercancel = () => show(false); }
      bottom.innerHTML = `<div class="speed" id="dSpeed"></div>${lastG && lastG.near ? `<p class="near" role="status">${drawer && !v.local ? `${N(v, guesser)} çok yaklaştı!` : 'Çok yakın! Bir harfi kontrol et.'}</p>` : ''}<ul class="guesses">${gs.guesses.map(x => `<li class="${x.ok ? 'ok' : x.near ? 'nr' : ''}">${esc(x.t)}</li>`).join('')}</ul>` +
        (drawer && !v.local ? '<div class="row"><button class="btn sm" data-give>Pas geç</button></div>' : `${v.local ? '<div class="row"><button class="btn sm" data-give>Pas geç</button></div>' : ''}<form class="row guess-f"><label class="vh" for="gIn">Tahminin</label><input id="gIn" autocomplete="off" autocapitalize="off" maxlength="40" placeholder="Tahminini yaz"><button class="btn pri">Gönder</button></form>`);
      const f = bottom.querySelector('form'); if (f) { f.onsubmit = e => { e.preventDefault(); const i = f.querySelector('input'); if (i.value.trim()) v.act({ k: 'guess', text: i.value }); i.value = ''; i.focus(); }; }
      const gv = bottom.querySelector('[data-give]'); if (gv) gv.onclick = () => v.act({ k: 'giveup' });
    } else {
      info.innerHTML = `Kelime: <b class="word reveal">${esc(gs.word)}</b>`; over.hidden = true;
      const G2 = gs.gain;
      bottom.innerHTML = `<p class="turn big ${gs.result === 'ok' ? 'mine' : ''}">${gs.result === 'ok' ? (you(v, G2.who) ? `${G2.secs} saniyede bildin!` : `${N(v, G2.who)} ${G2.secs} saniyede bildi!`) : gs.result === 'sure' ? 'Süre doldu' : 'Pas geçildi'}</p>
       ${gs.result === 'ok' ? `<div class="gain"><span><b>+${G2.g}</b>${you(v, G2.who) ? 'sana' : N(v, G2.who)}${G2.fast ? '<em>hız bonusu dahil</em>' : ''}</span><span><b>+${G2.d}</b>${you(v, gs.drawer) ? 'sana (çizen)' : N(v, gs.drawer) + ' (çizen)'}</span></div>${G2.record && gs.round > 1 ? '<p class="muted center-t">Bu oyunun en hızlı tahmini!</p>' : ''}` : '<p class="muted center-t">Bu turda kimse puan almadı.</p>'}
       ${gs.best ? `<p class="muted sm center-t">Rekor: ${you(v, gs.best.who) ? 'sen' : esc(v.name(gs.best.who))}, "${esc(gs.best.word)}", ${gs.best.secs} sn</p>` : ''}<div class="center"><button class="btn pri" data-next>Sıradaki tur (roller değişir)</button></div>`;
      bottom.querySelector('[data-next]').onclick = () => v.act({ k: 'next' });
    }
    clearInterval(root._tm);
    const tEl = root.querySelector('#dTime');
    const upd = () => {
      if (gs.phase !== 'draw') { tEl.textContent = ''; return; }
      const left = gs.endsAt - v.now(), s = Math.max(0, Math.ceil(left / 1000));
      tEl.innerHTML = `<span class="ring" style="--p:${Math.max(0, Math.min(1, left / DRAW_MS))}"><b>${s}</b></span>`; tEl.classList.toggle('low', s <= 10);
      const sp = root.querySelector('#dSpeed');
      if (sp) { const base = LEVELS[gs.lv]?.k || 1, fast = DRAW_MS - left <= FAST_MS; sp.innerHTML = `Şimdi bilinirse: <b>${N(v, guesser)} +${base + (fast ? 1 : 0)}</b> · <b>${N(v, gs.drawer)} +${base}</b>${fast ? ' <span class="fasttag">hız bonusu açık</span>' : ''}`; }
      const mk = root.querySelector('#dMask'); if (mk) { const t = mask(gs.word, gs.hints.slice(0, hintsOpen(gs, v.now()))); if (mk.textContent !== t) { mk.textContent = t; mk.classList.remove('flash'); void mk.offsetWidth; mk.classList.add('flash'); } }
    };
    upd(); root._tm = setInterval(upd, 500);
  },
  onMsg(root, m, gs) { if (m.t !== 'ink' || !root._ink) return; if (String(m.r) !== String(gs.round)) return; if (m.clear) root._clear(); else if (m.undo) root._undo(m.undo); else root._ink(m.s); }
};
function setupCanvas(root, v) {
  const cv = root.querySelector('#cv'), x = cv.getContext('2d'); x.lineCap = 'round'; x.lineJoin = 'round';
  const strokes = new Map();   // çizgi kimliği -> parçalar (geri almak için)
  const draw1 = s => { x.strokeStyle = s.c; x.lineWidth = s.w; x.beginPath(); s.p.forEach(([a, b], i) => { const X = a * cv.width, Y = b * cv.height; i ? x.lineTo(X, Y) : x.moveTo(X, Y); }); if (s.p.length === 1) x.lineTo(s.p[0][0] * cv.width + .1, s.p[0][1] * cv.height); x.stroke(); };
  const paint = s => { draw1(s); if (s.id) { if (!strokes.has(s.id)) strokes.set(s.id, []); strokes.get(s.id).push(s); } };
  root._ink = s => paint(s); root._clear = () => { x.clearRect(0, 0, cv.width, cv.height); strokes.clear(); root._mine = []; };
  root._undo = id => { if (!strokes.delete(id)) return; x.clearRect(0, 0, cv.width, cv.height); strokes.forEach(list => list.forEach(draw1)); };
  root._mine = [];
  let cur = null, buf = null, last = 0;
  const pt = e => { const r = cv.getBoundingClientRect(); return [Math.round((e.clientX - r.left) / r.width * 1000) / 1000, Math.round((e.clientY - r.top) / r.height * 1000) / 1000]; };
  const flush = () => { if (buf && buf.p.length > 1) { v.send('ink', { s: buf, r: root.dataset.round }); buf = { id: buf.id, c: buf.c, w: buf.w, p: [buf.p[buf.p.length - 1]] }; } };
  cv.addEventListener('pointerdown', e => { if (!root._canDraw) return; e.preventDefault(); cv.setPointerCapture(e.pointerId); const p = pt(e); const id = Math.random().toString(36).slice(2, 9); root._mine.push(id); cur = { id, c: root._col || '#1d1a2b', w: root._w || 6, p: [p] }; buf = { ...cur, p: [p] }; paint(cur); });
  // ara noktalar (getCoalescedEvents) da işlenir: hızlı çizimde çizgi kırık kırık olmaz
  cv.addEventListener('pointermove', e => { if (!cur) return; const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : []; for (const ev of (evs.length ? evs : [e])) { const p = pt(ev); const q = cur.p[cur.p.length - 1]; if (Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) < 0.002) continue; const seg = { id: cur.id, c: cur.c, w: cur.w, p: [q, p] }; cur.p.push(p); buf.p.push(p); paint(seg); } if (Date.now() - last > 45) { last = Date.now(); flush(); } });
  const end = () => { if (!cur) return; if (buf.p.length === 1 && cur.p.length === 1) v.send('ink', { s: cur, r: root.dataset.round }); else flush(); cur = null; buf = null; };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end); cv.addEventListener('pointerleave', end);
}

// ---------------- KELİME ZİNCİRİ ----------------
const CHAIN_MS = 10000;
const START = WORDS.filter(w => !w.includes(' ') && !/[ğ]$/.test(w));
const lastLetter = w => { const s = trLow(w).replace(/[^a-zçğıöşüâîû]/g, ''); let l = s.slice(-1); if (l === 'ğ') l = s.slice(-2, -1); return l; };
const chain = {
  id: 'chain', name: 'Kelime Zinciri', desc: 'Bir önceki kelimenin son harfiyle yeni kelime bul. Her kelime için 10 saniyen var.',
  init: () => ({ words: [{ w: START[Math.floor(Math.random() * START.length)], who: null }], turn: 'h', endsAt: 0, started: false, msg: '', lost: null, count: 0 }),
  seat: gs => gs.lost ? null : gs.turn,
  reduce(gs, a, who, ctx) {
    const startTimer = () => { gs.endsAt = ctx.now() + CHAIN_MS; gs.started = true; };
    if (a.k === 'word' && !gs.lost && gs.turn === who) {
      const w = trLow(a.w).slice(0, 30), prev = gs.words[gs.words.length - 1].w;
      if (!/^[a-zçğıöşüâîû]{2,}$/.test(w)) { gs.msg = 'Yalnızca harflerden oluşan, en az 2 harfli tek bir kelime yaz.'; return gs; }
      if (w[0] !== lastLetter(prev)) { gs.msg = `Kelime "${lastLetter(prev).toLocaleUpperCase('tr-TR')}" harfiyle başlamalı.`; return gs; }
      if (gs.words.some(x => x.w === w)) { gs.msg = 'Bu kelime bu zincirde zaten kullanıldı.'; return gs; }
      gs.words.push({ w, who, ok: inDict(w) }); gs.words = gs.words.slice(-40); gs.turn = other(who); gs.msg = ''; startTimer(); gs.count++;
      if (gs.count === 15) { ctx.badge('h', 'zincir'); ctx.badge('g', 'zincir'); }
    } else if (a.k === 'object' && !gs.lost) {
      const lw = gs.words[gs.words.length - 1];
      if (lw.who && lw.who !== who && (lw.ok ?? inDict(lw.w)) === true) { gs.msg = `"${lw.w}" TDK sözlüğünde var, itiraz geçersiz. Süre devam ediyor.`; return gs; }
      if (lw.who && lw.who !== who) { gs.words.pop(); gs.count = Math.max(0, gs.count - 1); gs.turn = lw.who; gs.msg = `${ctx.names[who]} itiraz etti: "${lw.w}" sözlükte bulunamadı, geçersiz sayıldı. ${ctx.names[lw.who]} yeni bir kelime bulmalı.`; startTimer(); }
    } else if (a.k === 'tick' && gs.started && !gs.lost && ctx.now() > gs.endsAt) { gs.lost = gs.turn; ctx.award(other(gs.turn), 1, 'Zincir galibiyeti'); ctx.win(other(gs.turn)); }
    else if (a.k === 'again' && gs.lost) { const n = chain.init(); n.turn = other(gs.lost); return n; }
    return gs;
  },
  tick: (gs, now) => gs.started && !gs.lost && now > gs.endsAt,
  view(root, gs, v) {
    const prev = gs.words[gs.words.length - 1], L = lastLetter(prev.w).toLocaleUpperCase('tr-TR'), my = gs.turn === v.me && !gs.lost;
    const flip = root._last !== prev.w; root._last = prev.w;
    const hadFocus = document.activeElement && document.activeElement.id === 'wIn';
    root.innerHTML = `<div class="chain-head"><div>Son kelime<b class="${[...prev.w].length > 8 ? 'long' : ''}" title="${esc(prev.w)}">${esc(prev.w)}</b></div><div class="letter ${flip ? 'flip' : ''}" aria-label="Başlaması gereken harf: ${esc(L)}">${esc(L)}</div><div class="timer" id="cTime"></div></div>
     ${gs.lost ? `${result(v, gs, other(gs.lost))}<p class="muted center-t">${gs.lost === v.me && !v.local ? 'Süren doldu.' : `${N(v, gs.lost)} süresinde kelime bulamadı.`}</p><div class="center"><button class="btn pri" data-again>Yeni zincir</button></div>` : turnLine(v, gs.turn, `: "${esc(L)}" ile başlayan bir kelime`)}
     ${my ? `<form class="row guess-f"><label class="vh" for="wIn">Kelimen</label><input id="wIn" autocomplete="off" autocapitalize="off" maxlength="30" placeholder="${esc(L)} ile başlayan kelime"><button class="btn pri">Gönder</button></form>` : ''}
     ${gs.msg ? `<p class="note">${esc(gs.msg)}</p>` : ''}
     ${!gs.lost && prev.who && prev.who !== v.me ? (prev.ok === true ? `<p class="muted sm center-t dict-ok">✓ "${esc(prev.w)}" TDK sözlüğünde var</p>` : `<div class="row"><button class="btn sm ${prev.ok === false ? 'pri' : ''}" data-obj>${prev.ok === false ? `"${esc(prev.w)}" sözlükte yok, itiraz et` : `İtiraz et: "${esc(prev.w)}" gerçek bir kelime değil`}</button></div>`) : ''}
     <p class="muted sm center-t">Zincir: <b>${gs.count}</b> kelime · süresi dolan kaybeder, diğeri 1 puan alır</p>
     <ol class="chain">${gs.words.slice().reverse().map((x, i) => `<li class="${x.who ? 'p' + x.who : ''} ${i === 0 && x.who && flip ? 'new' : ''}"><span>${esc(x.w)}${x.ok === true ? ' <i class="tdk" title="TDK sözlüğünde var">✓</i>' : x.ok === false ? ' <i class="tdk no" title="Sözlükte bulunamadı">?</i>' : ''}</span><small>${x.who ? esc(v.name(x.who)) : 'başlangıç'}</small></li>`).join('')}</ol>`;
    const f = root.querySelector('form'); if (f) { f.onsubmit = e => { e.preventDefault(); const i = f.querySelector('input'); if (i.value.trim()) v.act({ k: 'word', w: i.value }); i.value = ''; }; if (hadFocus || flip) f.querySelector('input').focus({ preventScroll: true }); }
    const ob = root.querySelector('[data-obj]'); if (ob) ob.onclick = () => v.act({ k: 'object' });
    const ag = root.querySelector('[data-again]'); if (ag) ag.onclick = () => v.act({ k: 'again' });
    clearInterval(root._tm); const t = root.querySelector('#cTime');
    const upd = () => { if (!gs.started || gs.lost) { t.innerHTML = gs.started ? '' : '<small class="muted">süre ilk kelimeyle başlar</small>'; return; } const s = Math.max(0, Math.ceil((gs.endsAt - v.now()) / 1000)); t.innerHTML = `<span class="ring" style="--p:${Math.max(0, Math.min(1, (gs.endsAt - v.now()) / CHAIN_MS))}"><b>${s}</b></span>`; t.classList.toggle('low', s <= 3); };
    upd(); root._tm = setInterval(upd, 300);
  }
};

// ---------------- BENİ NE KADAR TANIYORSUN ----------------
export const ABOUT_COUNTS = [5, 10, 15, 20, 30];
const TIERS = [[90, 'Ruh eşi seviyesi! Birbirinizi ezbere biliyorsunuz.'], [70, 'Birbirinizi çok iyi tanıyorsunuz!'], [50, 'Fena değil, ama keşfedecek daha çok şey var.'], [25, 'Daha çok sohbet lazım; bu akşam konuşun!'], [0, 'Yeni tanışmış gibisiniz… bir tur daha oynayın!']];
const tier = p => TIERS.find(([m]) => p >= m)[1];
const aboutPool = cat => ABOUT.map((_, i) => i).filter(i => cat === 'hepsi' || ABOUT[i][2] === cat);
const pickQ = (cat, used) => { let p = aboutPool(cat).filter(i => !used.includes(i)); if (!p.length) p = aboutPool(cat); return p[Math.floor(Math.random() * p.length)]; };
const about = {
  id: 'about', name: 'Beni Ne Kadar Tanıyorsun?', desc: 'Biriniz kendi cevabını gizlice seçer, diğeri onun ne seçtiğini tahmin eder. Sonunda kim kimi daha iyi tanıyor, görün.',
  init: (n = null, cat = 'hepsi') => ({ phase: n ? 'play' : 'setup', n: n || 10, cat, round: 1, subject: 'h', q: pickQ(cat, []), ans: { h: null, g: null }, reveal: false, used: [], hits: { h: 0, g: 0 }, asked: { h: 0, g: 0 }, streak: { h: 0, g: 0 }, bestStreak: { h: 0, g: 0 }, done: false, bonus: { h: 0, g: 0 } }),
  seat: gs => gs.phase === 'setup' ? 'h' : gs.done || gs.reveal ? null : gs.ans[gs.subject] == null ? gs.subject : other(gs.subject), secret: gs => gs.phase !== 'setup',
  reduce(gs, a, who, ctx) {
    if (gs.phase === 'setup') {
      if (a.k === 'cat' && (a.c === 'hepsi' || ABOUT_CATS[a.c])) { gs.cat = a.c; return gs; }
      if (a.k === 'start' && ABOUT_COUNTS.includes(a.n)) return about.init(Math.min(a.n, aboutPool(gs.cat).length), gs.cat);
      return gs;
    }
    if (a.k === 'answer' && !gs.reveal && !gs.done && gs.ans[who] == null && a.v >= 0 && a.v < 4) {
      gs.ans[who] = a.v;
      if (gs.ans.h != null && gs.ans.g != null) {
        gs.reveal = true; const gu = other(gs.subject); gs.asked[gu]++;
        if (gs.ans.h === gs.ans.g) {
          gs.hits[gu]++; gs.streak[gu]++; gs.bestStreak[gu] = Math.max(gs.bestStreak[gu], gs.streak[gu]);
          ctx.award(gu, 1, 'Doğru tahmin'); ctx.cheer(gu, 'Bildin!');
          if (gs.streak[gu] >= 3) ctx.award(gu, 1, `${gs.streak[gu]} doğru üst üste`);
        } else gs.streak[gu] = 0;
      }
    } else if (a.k === 'next' && gs.reveal) {
      gs.used.push(gs.q);
      if (gs.round >= gs.n) {
        gs.done = true;
        for (const w of ['h', 'g']) { const p = gs.asked[w] ? gs.hits[w] / gs.asked[w] : 0; if (gs.asked[w] >= 3 && p >= 0.8) { gs.bonus[w] = 3; ctx.award(w, 3, 'Çok iyi tanıyor'); } if (gs.asked[w] >= 5 && p >= 0.9 && gs.n >= 10) ctx.badge(w, 'ruhesi'); }
        const ph = gs.hits.h / (gs.asked.h || 1), pg = gs.hits.g / (gs.asked.g || 1);
        if (gs.hits.h + gs.hits.g > 0) { if (ph === pg) ctx.draw(); else ctx.win(ph > pg ? 'h' : 'g'); }
        return gs;
      }
      gs.round++; gs.subject = other(gs.subject); gs.q = pickQ(gs.cat, gs.used); gs.ans = { h: null, g: null }; gs.reveal = false;
    } else if (a.k === 'again' && gs.done) { const n = about.init(); n.cat = gs.cat; return n; }
    return gs;
  },
  view(root, gs, v) {
    const o = v.other;
    if (gs.phase === 'setup') {
      const cats = [['hepsi', 'Karışık'], ...Object.entries(ABOUT_CATS)];
      root.innerHTML = `<div class="explain"><div class="ex-step"><i>1</i><span>Her soru sırayla <b>birinizle ilgilidir</b>.</span></div><div class="ex-step"><i>2</i><span>Soru kiminle ilgiliyse o, <b>kendi gerçek cevabını</b> gizlice seçer.</span></div><div class="ex-step"><i>3</i><span>Diğeri, <b>onun ne seçtiğini tahmin eder</b>. Cevaplar aynı anda açılır.</span></div></div>
       <h2 class="q center-t">Hangi konular?</h2>
       <div class="chips">${cats.map(([k, t]) => `<button class="chip ${gs.cat === k ? 'on' : ''}" data-c="${k}">${esc(t)}<small>${aboutPool(k).length}</small></button>`).join('')}</div>
       <h2 class="q center-t" style="margin-top:18px">Kaç soru olsun?</h2>
       <div class="nset">${ABOUT_COUNTS.map(n => `<button class="btn ${n === 10 ? 'pri' : ''}" data-n="${n}">${n}</button>`).join('')}</div>
       <div class="rules"><b>Puanlar</b><span>Doğru tahmin <i>+1</i></span><span>3 ve üstü doğru seri <i>her biri +1</i></span><span>%80 ve üstü tanıma <i>+3</i></span></div>`;
      root.querySelectorAll('[data-c]').forEach(b => b.onclick = () => v.act({ k: 'cat', c: b.dataset.c }));
      root.querySelectorAll('[data-n]').forEach(b => b.onclick = () => v.act({ k: 'start', n: +b.dataset.n }));
      return;
    }
    const [q, opts, qc] = ABOUT[gs.q], subj = gs.subject === v.me;
    const pct = w => gs.asked[w] ? Math.round(100 * gs.hits[w] / gs.asked[w]) : 0;
    if (gs.done) {
      const avg = Math.round((pct('h') + pct('g')) / 2);
      const meN = v.local ? v.name(v.me) : null;
      root.innerHTML = `<p class="turn big">Sonuç · ${gs.n} soru</p><div class="match-res">
        <div><b class="cnt" data-v="${pct(v.me)}">%${pct(v.me)}</b><span>${meN ? `${esc(meN)}, ${esc(acc(v.name(o)))} bu kadar tanıyor` : `Sen ${esc(acc(v.name(o)))} bu kadar tanıyorsun`}</span><div class="meter"><i style="width:${pct(v.me)}%"></i></div></div>
        <div><b class="cnt" data-v="${pct(o)}">%${pct(o)}</b><span>${esc(v.name(o))} ${meN ? esc(acc(meN)) : 'seni'} bu kadar tanıyor</span><div class="meter"><i style="width:${pct(o)}%"></i></div></div></div>
       <p class="tier">${tier(avg)}</p><p class="muted sm center-t">En uzun doğru serisi: ${v.local ? esc(v.name(v.me)) : 'sen'} ${gs.bestStreak[v.me]} · ${esc(v.name(o))} ${gs.bestStreak[o]}</p>${gs.bonus[v.me] || gs.bonus[o] ? `<p class="streak">Çok iyi tanıma bonusu (+3): ${[gs.bonus[v.me] ? esc(v.local ? v.name(v.me) : 'sen') : '', gs.bonus[o] ? esc(v.name(o)) : ''].filter(Boolean).join(' ve ')}</p>` : ''}<div class="center"><button class="btn pri" data-again>Yeniden oyna</button></div>`;
      root.querySelector('[data-again]').onclick = () => v.act({ k: 'again' });
      return;
    }
    const subjN = v.name(gs.subject);
    const title = subj ? (v.local ? `${esc(v.name(v.me))}, bu soru seninle ilgili: kendi cevabını seç` : 'Bu soru seninle ilgili: kendi cevabını seç')
      : (v.local ? `${esc(v.name(v.me))}, ${esc(subjN)} ne cevap verdi? Tahmin et` : `${esc(subjN)} ne cevap verdi? Tahmin et`);
    const gu = other(gs.subject), hit = gs.reveal && gs.ans.h === gs.ans.g, st = gs.streak[gu], fresh = root._q !== gs.q;
    root.innerHTML = `<div class="aprog"><p class="muted sm">Soru ${gs.round} / ${gs.n}</p><div class="meter"><i style="width:${Math.round(100 * (gs.round - (gs.reveal ? 0 : 1)) / gs.n)}%"></i></div></div>
     <div class="whois ${subj ? 'mine' : ''}"><span class="av sm a${gs.subject}">${esc(subjN.slice(0, 1).toLocaleUpperCase('tr-TR'))}</span><p class="q-sub">${title}</p></div>
     <span class="qcat">${esc(ABOUT_CATS[qc] || '')}</span><h2 class="q ${fresh ? 'enter' : ''}">${esc(q)}</h2>
     <div class="opts ${fresh ? 'enter' : ''} ${gs.reveal ? 'rev' : ''}">${opts.map((x, i) => {
      let cls = ''; if (gs.reveal) { if (i === gs.ans[gs.subject]) cls = 'truth'; if (i === gs.ans[gu] && !hit) cls += ' wrongp'; } else if (gs.ans[v.me] === i) cls = 'on';
      return `<button class="opt ${cls}" data-v="${i}" ${gs.reveal || gs.ans[v.me] != null ? 'disabled' : ''}><span>${esc(x)}</span>${gs.reveal && i === gs.ans[gs.subject] ? `<small>${esc(subjN)}: gerçek cevap</small>` : ''}${gs.reveal && i === gs.ans[gu] && !hit ? '<small>tahmin</small>' : ''}</button>`;
    }).join('')}</div>
     ${gs.reveal ? `<p class="turn big ${hit ? 'mine' : ''}">${you(v, gu) ? (hit ? 'Bildin! ♥' : 'Bilemedin') : (hit ? `${N(v, gu)} bildi! ♥` : `${N(v, gu)} bilemedi`)}</p>${hit ? `<p class="streak">+1${st >= 3 ? ` · ${st} doğru üst üste, +1 seri bonusu` : ''}</p>` : ''}<div class="center"><button class="btn pri" data-next>${gs.round >= gs.n ? 'Sonucu gör' : 'Sonraki soru'}</button></div>` :
        `<p class="turn">${gs.ans[v.me] != null ? (gs.ans[o] != null ? '' : `Seçimin kaydedildi. ${N(v, o)} bekleniyor…`) : (gs.ans[o] != null ? `${N(v, o)} seçti, sıra sende` : '')}</p>`}
     <p class="muted sm center-t">Tanıma: ${v.local ? esc(v.name(v.me)) : 'sen'} ${gs.hits[v.me]}/${gs.asked[v.me]} · ${esc(v.name(o))} ${gs.hits[o]}/${gs.asked[o]}</p>`;
    root._q = gs.q;
    root.querySelectorAll('.opt').forEach(b => b.onclick = () => v.act({ k: 'answer', v: +b.dataset.v }));
    const n = root.querySelector('[data-next]'); if (n) n.onclick = () => v.act({ k: 'next' });
  }
};

// ---------------- HANGİSİNİ SEÇERDİN ----------------
const wyrPool = cat => WYR.map((_, i) => i).filter(i => cat === 'hepsi' || WYR[i][2] === cat);
const pickW = (cat, used) => { let p = wyrPool(cat).filter(i => !used.includes(i)); if (!p.length) p = wyrPool(cat); return p[Math.floor(Math.random() * p.length)]; };
const wyr = {
  id: 'wyr', name: 'Hangisini Seçerdin?', desc: 'İki seçenekten birini ikiniz de gizlice seçin. Aynı şeyi seçerseniz puan sizin; uyumunuzu görün.',
  init: (cat = 'hepsi') => ({ cat, q: pickW(cat, []), pick: { h: null, g: null }, reveal: false, used: [], same: 0, total: 0, run: 0, bestRun: 0 }),
  seat: gs => gs.reveal ? null : gs.pick.h == null ? 'h' : gs.pick.g == null ? 'g' : null, secret: () => true,
  reduce(gs, a, who, ctx) {
    if (a.k === 'cat' && (a.c === 'hepsi' || WYR_CATS[a.c]) && !gs.reveal && gs.pick.h == null && gs.pick.g == null) { const n = wyr.init(a.c); n.same = gs.same; n.total = gs.total; n.run = gs.run; n.bestRun = gs.bestRun; return n; }
    if (a.k === 'pick' && !gs.reveal && gs.pick[who] == null && (a.v === 0 || a.v === 1)) {
      gs.pick[who] = a.v;
      if (gs.pick.h != null && gs.pick.g != null) {
        gs.reveal = true; gs.total++;
        if (gs.pick.h === gs.pick.g) {
          gs.same++; gs.run++; gs.bestRun = Math.max(gs.bestRun, gs.run);
          ctx.award('h', 1, 'Aynı seçim'); ctx.award('g', 1, 'Aynı seçim'); ctx.cheer('both', 'Aynı seçim!');
          if (gs.run >= 3) { ctx.award('h', 1, `Uyum serisi ×${gs.run}`); ctx.award('g', 1, `Uyum serisi ×${gs.run}`); }
          if (gs.run === 5) { ctx.badge('h', 'aynikafa'); ctx.badge('g', 'aynikafa'); }
        } else gs.run = 0;
      }
    } else if (a.k === 'next' && gs.reveal) { gs.used.push(gs.q); if (gs.used.length >= wyrPool(gs.cat).length) gs.used = []; gs.q = pickW(gs.cat, gs.used); gs.pick = { h: null, g: null }; gs.reveal = false; }
    return gs;
  },
  view(root, gs, v) {
    const [A, B, qc] = WYR[gs.q], o = v.other, pct = gs.total ? Math.round(100 * gs.same / gs.total) : 0, fresh = root._q !== gs.q; root._q = gs.q;
    const cats = [['hepsi', 'Karışık'], ...Object.entries(WYR_CATS)], canCat = !gs.reveal && gs.pick.h == null && gs.pick.g == null;
    const same = gs.pick.h === gs.pick.g;
    root.innerHTML = `<div class="chips sm">${cats.map(([k, t]) => `<button class="chip ${gs.cat === k ? 'on' : ''}" data-c="${k}" ${canCat ? '' : 'disabled'}>${esc(t)}</button>`).join('')}</div>
     <div class="uyum"><span>Uyum</span><div class="meter"><i style="width:${pct}%"></i></div><b>%${pct}</b><small class="muted">${gs.same}/${gs.total}${gs.run >= 2 ? ` · seri ${gs.run}` : ''}</small></div>
     <h2 class="q center-t">Hangisini seçerdin?</h2><p class="center-t"><span class="qcat">${esc(WYR_CATS[qc] || '')}</span></p>
     <div class="wyr ${fresh ? 'enter' : ''}">${[A, B].map((x, i) => `<button class="wy wy${i} ${!gs.reveal && gs.pick[v.me] === i ? 'on' : ''} ${gs.reveal ? 'rv' : ''} ${gs.reveal && (gs.pick.h === i || gs.pick.g === i) ? 'chosen' : ''}" data-v="${i}" ${gs.reveal || gs.pick[v.me] != null ? 'disabled' : ''}><span>${esc(x)}</span>${gs.reveal ? `<small>${[gs.pick[v.me] === i ? (v.local ? esc(v.name(v.me)) : 'Sen') : '', gs.pick[o] === i ? esc(v.name(o)) : ''].filter(Boolean).join(' + ') || '&nbsp;'}</small>` : ''}</button>`).join('<b class="or">ya da</b>')}</div>
     ${gs.reveal ? `<p class="turn big ${same ? 'mine' : ''}">${same ? 'Aynı seçim! ♥' : 'Farklı seçtiniz'}</p>${same ? `<p class="streak">İkinize de +1${gs.run >= 3 ? ' · uyum serisi +1' : ''}</p>` : '<p class="muted center-t">Neden öyle seçtiğinizi birbirinize anlatın!</p>'}<div class="center"><button class="btn pri" data-next>Sonraki soru</button></div>` :
        `<p class="turn">${gs.pick[v.me] != null ? (gs.pick[o] != null ? '' : `Seçimin kaydedildi. ${N(v, o)} bekleniyor…`) : (gs.pick[o] != null ? `${N(v, o)} seçti, sıra sende` : 'İkiniz de kendi tercihinizi seçin')}</p>`}`;
    root.querySelectorAll('.wy').forEach(b => b.onclick = () => v.act({ k: 'pick', v: +b.dataset.v }));
    root.querySelectorAll('.chip[data-c]').forEach(b => b.onclick = () => v.act({ k: 'cat', c: b.dataset.c }));
    const n = root.querySelector('[data-next]'); if (n) n.onclick = () => v.act({ k: 'next' });
  }
};

export const GAMES = [xox, c4, rps, draw, chain, about, wyr, ...GAMES2];
export const GROUPS = [['Klasik oyunlar', ['xox', 'c4', 'rps']], ['Hız ve hafıza', ['tug', 'simon', 'timer']], ['Çizim, kelime ve bilgi', ['draw', 'chain', 'emoji', 'guess']], ['Çift soruları', ['about', 'wyr']]];
export const RULES = [
  ['XOX, Dört Bağlantı, Taş Kağıt Makas', 'kazanana 1 puan'],
  ['Çiz & Tahmin', 'bilinirse tahmin eden ve çizen kelimenin zorluğu kadar puan alır (kolay 1, orta 2, zor 3); ilk 20 saniyede bilinirse +1 hız bonusu'],
  ['Kelime Zinciri', 'süresi dolan kaybeder, diğeri 1 puan alır'],
  ['Beni Ne Kadar Tanıyorsun?', 'doğru tahmin 1, 3 ve üstü doğru seride her doğruya +1, %80 ve üstü tanımaya +3'],
  ['Hangisini Seçerdin?', 'aynı seçimde ikinize 1, uyum serisinde +1'], ...RULES2];
