// Görsel efektler: açılış, oyun girişi, kutlama, puan baloncukları, bildirimler, pencereler, konfeti.
// Hepsi kısa ve yumuşak; "hareketi azalt" ayarı açıksa animasyonsuz çalışır.
const reduce = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const HEART = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 27s-11-6.6-11-14a6 6 0 0 1 11-3.3A6 6 0 0 1 27 13c0 7.4-11 14-11 14z"/></svg>';

let popLayer = null;
function layer() {
  if (popLayer && document.body.contains(popLayer)) return popLayer;
  popLayer = document.createElement('div');
  popLayer.className = 'pop-layer';
  popLayer.setAttribute('aria-hidden', 'true');
  document.body.appendChild(popLayer);
  return popLayer;
}

/** Uygulama açılışı: kalp atar, isim belirir, sonra açılır (yalnızca ilk açılışta, ~1 sn) */
export function splash() {
  if (reduce()) return;
  const d = document.createElement('div');
  d.className = 'splash';
  d.innerHTML = `<div class="sp-in"><span class="sp-heart">${HEART}</span><b>${'Aşgım'.split('').map((c, i) => `<i style="--i:${i}">${c}</i>`).join('')}</b><small>birlikte oyunlar</small></div>`;
  document.body.appendChild(d);
  d.onclick = () => d.remove();
  setTimeout(() => d.classList.add('out'), 1150);
  setTimeout(() => d.remove(), 1600);
}

/** Oyun girişi: görsel, ad ve (ilk seferde) kısa kurallar. Dokununca ya da birkaç saniyede kapanır. */
export function intro({ art, title, desc, steps, id }) {
  if (reduce() && !steps) return;
  document.querySelector('.intro')?.remove();
  const d = document.createElement('div');
  d.className = 'intro' + (steps ? ' full' : '');
  d.setAttribute('role', 'dialog');
  d.innerHTML = `<div class="in-card art-${id}"><div class="in-art">${art}</div><h2>${esc(title)}</h2>
    ${steps ? `<p class="muted">${esc(desc)}</p><ol class="steps">${steps.map((s, i) => `<li style="--i:${i}">${esc(s)}</li>`).join('')}</ol><button class="btn pri big" data-go>Anladım, başlayalım</button>` : '<p class="in-go">Hazır mısın?</p>'}
    <i class="in-bar" style="--t:${steps ? 9 : 1.5}s"></i></div>`;
  document.body.appendChild(d);
  const close = () => { if (!d.isConnected) return; d.classList.add('out'); setTimeout(() => d.remove(), 300); };
  d.addEventListener('click', e => { if (!steps || e.target === d || e.target.closest('[data-go]')) close(); });
  setTimeout(close, steps ? 9000 : 1500);
}

/** Oyun sonu: kazanan için konfetili kutlama, kaybeden için yumuşak bir kart, beraberlikte el sıkışma */
export function celebrate({ kind, title, sub, who }) {
  document.querySelector('.celeb')?.remove();
  const d = document.createElement('div');
  d.className = 'celeb k-' + kind + (who ? ' c' + who : '');
  d.setAttribute('role', 'status');
  const icon = kind === 'win' ? '<svg viewBox="0 0 48 48" class="crown"><path d="M6 36l4-20 9 9 5-14 5 14 9-9 4 20z"/><rect x="6" y="38" width="36" height="5" rx="2"/></svg>'
    : kind === 'draw' ? '<svg viewBox="0 0 48 48" class="hands"><path d="M8 26l8-8 8 6 8-6 8 8-12 12z"/></svg>' : '<svg viewBox="0 0 48 48" class="again"><path d="M36 14a14 14 0 1 0 4 10"/><path d="M38 6v9h-9"/></svg>';
  d.innerHTML = `<div class="celeb-in">${icon}<b>${esc(title)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</div>`;
  d.onclick = () => d.remove();
  document.body.appendChild(d);
  if (kind === 'win') confetti();
  setTimeout(() => { d.classList.add('out'); setTimeout(() => d.remove(), 350); }, kind === 'win' ? 2300 : 1600);
}

/** Küçük başarı: ekranın ortasından süzülen kalpler (bildin, aynı seçim…) */
export function burst(w) {
  if (reduce()) return;
  const d = document.createElement('div');
  d.className = 'burst' + (w === 'both' ? '' : ' c' + w);
  d.setAttribute('aria-hidden', 'true');
  d.innerHTML = Array.from({ length: 9 }, (_, i) => `<i style="--a:${i * 40 + Math.random() * 20}deg;--d:${(i % 3) * 0.05}s;--s:${0.6 + Math.random() * 0.6}">${HEART}</i>`).join('');
  document.body.appendChild(d);
  setTimeout(() => d.remove(), 1300);
}

/** "+3 Galibiyet" gibi yukarı süzülen puan baloncuğu. w: 'h' | 'g' (renk) */
export function pointPop(n, label, w, who, k = 0) {
  const d = document.createElement('div');
  d.className = 'ptpop c' + w + (n < 0 ? ' neg' : '');
  d.style.setProperty('--k', k);
  d.innerHTML = `<b>${n > 0 ? '+' : ''}${n}</b><span>${esc(label)}${who ? ' · ' + esc(who) : ''}</span>`;
  layer().appendChild(d);
  setTimeout(() => d.remove(), 2200 + k * 180);
}

let toastQ = [], toastOn = false;
/** Üstten kayan bildirim (rozet, seviye). html güvenli metin olmalı. */
export function toast(html, sub = '') {
  toastQ.push([html, sub]);
  if (!toastOn) nextToast();
}
function nextToast() {
  const it = toastQ.shift();
  if (!it) { toastOn = false; return; }
  toastOn = true;
  const d = document.createElement('div');
  d.className = 'toast';
  d.setAttribute('role', 'status');
  d.innerHTML = `<div>${it[0]}</div>${it[1] ? `<small>${esc(it[1])}</small>` : ''}`;
  document.body.appendChild(d);
  let gone = false;
  const out = () => { if (gone) return; gone = true; d.classList.add('out'); setTimeout(() => { d.remove(); nextToast(); }, 350); };
  d.onclick = out;
  setTimeout(out, 3000);
}

/** Pencere; arka plana dokununca ya da Kapat ile kapanır. Öğeyi döndürür. */
export function modal(html, { close = 'Kapat' } = {}) {
  document.querySelector('.modal')?.remove();
  const m = document.createElement('div');
  m.className = 'modal';
  m.setAttribute('role', 'dialog');
  m.setAttribute('aria-modal', 'true');
  m.innerHTML = `<div class="modal-in">${html}${close ? `<div class="center"><button class="btn" data-close>${esc(close)}</button></div>` : ''}</div>`;
  m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-close]')) m.remove(); });
  document.body.appendChild(m);
  const f = m.querySelector('[data-close]'); if (f) f.focus({ preventScroll: true });
  return m;
}

/** Onay penceresi (tarayıcının çirkin confirm kutusu yerine) */
export function confirm(title, sub, okLabel, onOk) {
  const m = modal(`<h2>${esc(title)}</h2>${sub ? `<p class="muted">${esc(sub)}</p>` : ''}<div class="center"><button class="btn" data-close>Vazgeç</button><button class="btn pri" data-ok>${esc(okLabel)}</button></div>`, { close: '' });
  m.querySelector('[data-ok]').onclick = () => { m.remove(); onOk(); };
}

/** Gelen davet */
export function invite({ name, onYes, onNo }) {
  const m = modal(`<div class="invite"><span class="inv-heart">${HEART}</span><h2>${esc(name)} seni oyuna çağırıyor</h2><p class="muted">Katılırsan aynı odaya bağlanırsınız ve oyunlar açılır.</p>
    <div class="center"><button class="btn" data-no>Şimdi değil</button><button class="btn pri" data-yes>Katıl</button></div></div>`, { close: '' });
  m.querySelector('[data-yes]').onclick = () => { m.remove(); onYes(); };
  m.querySelector('[data-no]').onclick = () => { m.remove(); onNo(); };
  try { navigator.vibrate && navigator.vibrate([60, 60, 60]); } catch (e) {}
}

/** Kalpli konfeti (kanvas). */
export function confetti() {
  if (reduce()) return;
  const c = document.createElement('canvas');
  c.className = 'confetti';
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  c.width = innerWidth * dpr; c.height = innerHeight * dpr;
  document.body.appendChild(c);
  const x = c.getContext('2d');
  x.scale(dpr, dpr);
  const cols = ['#ec4899', '#8b5cf6', '#f59e0b', '#22c55e', '#3b82f6', '#f43f5e'];
  const P = Array.from({ length: 80 }, (_, i) => ({
    x: innerWidth / 2 + (Math.random() - .5) * 80, y: innerHeight * .42,
    vx: (Math.random() - .5) * 13, vy: -Math.random() * 14 - 5,
    r: Math.random() * Math.PI, vr: (Math.random() - .5) * .3,
    s: 6 + Math.random() * 7, c: cols[i % cols.length], h: i % 3 === 0
  }));
  const heart = (s) => { x.beginPath(); x.moveTo(0, s * .3); x.bezierCurveTo(0, 0, -s * .5, 0, -s * .5, s * .3); x.bezierCurveTo(-s * .5, s * .6, 0, s * .8, 0, s); x.bezierCurveTo(0, s * .8, s * .5, s * .6, s * .5, s * .3); x.bezierCurveTo(s * .5, 0, 0, 0, 0, s * .3); x.fill(); };
  const t0 = performance.now();
  const step = t => {
    const e = (t - t0) / 1000;
    x.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of P) {
      p.vy += .42; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.globalAlpha = Math.max(0, 1 - e / 2); x.fillStyle = p.c;
      if (p.h) heart(p.s * 1.3); else x.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
      x.restore();
    }
    if (e < 2.1) requestAnimationFrame(step); else c.remove();
  };
  requestAnimationFrame(step);
}

/** .cnt[data-v] öğelerinde sayıyı önceki değerden yeni değere saydır. */
const lastVals = new Map();
export function countUp(root) {
  root.querySelectorAll('.cnt[data-v]').forEach((el, i) => {
    const key = 'c' + i, to = +el.dataset.v, from = lastVals.has(key) ? lastVals.get(key) : to;
    lastVals.set(key, to);
    animateNum(el, from, to);
  });
}
export function setNum(el, v) {
  if (!el) return;
  const from = +el.textContent || 0;
  if (from === v) return;
  animateNum(el, from, v);
  el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
}
function animateNum(el, from, to) {
  const pre = el.textContent.startsWith('%') ? '%' : '';
  if (from === to || reduce()) { el.textContent = pre + to; return; }
  const t0 = performance.now(), d = 600;
  const f = t => { const p = Math.min(1, (t - t0) / d), e = 1 - Math.pow(1 - p, 3); el.textContent = pre + Math.round(from + (to - from) * e); if (p < 1) requestAnimationFrame(f); };
  requestAnimationFrame(f);
}
