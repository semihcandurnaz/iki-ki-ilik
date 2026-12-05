// Görsel efektler: puan baloncukları, bildirimler, pencere, konfeti, sayı animasyonu.
const reduce = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let popLayer = null;
function layer() {
  if (popLayer && document.body.contains(popLayer)) return popLayer;
  popLayer = document.createElement('div');
  popLayer.className = 'pop-layer';
  popLayer.setAttribute('aria-hidden', 'true');
  document.body.appendChild(popLayer);
  return popLayer;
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
  d.onclick = () => d.remove();
  setTimeout(() => { d.classList.add('out'); setTimeout(() => { d.remove(); nextToast(); }, 350); }, 2800);
}

/** Basit pencere; arka plana dokununca ya da Kapat ile kapanır. */
export function modal(html) {
  document.querySelector('.modal')?.remove();
  const m = document.createElement('div');
  m.className = 'modal';
  m.setAttribute('role', 'dialog');
  m.setAttribute('aria-modal', 'true');
  m.innerHTML = `<div class="modal-in">${html}<div class="center"><button class="btn pri" data-close>Kapat</button></div></div>`;
  m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-close]')) m.remove(); });
  document.body.appendChild(m);
  m.querySelector('[data-close]').focus();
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
  const P = Array.from({ length: 90 }, (_, i) => ({
    x: innerWidth / 2 + (Math.random() - .5) * 80, y: innerHeight * .42,
    vx: (Math.random() - .5) * 14, vy: -Math.random() * 15 - 5,
    r: Math.random() * Math.PI, vr: (Math.random() - .5) * .3,
    s: 6 + Math.random() * 8, c: cols[i % cols.length], h: i % 3 === 0
  }));
  const heart = (s) => { x.beginPath(); x.moveTo(0, s * .3); x.bezierCurveTo(0, 0, -s * .5, 0, -s * .5, s * .3); x.bezierCurveTo(-s * .5, s * .6, 0, s * .8, 0, s); x.bezierCurveTo(0, s * .8, s * .5, s * .6, s * .5, s * .3); x.bezierCurveTo(s * .5, 0, 0, 0, 0, s * .3); x.fill(); };
  const t0 = performance.now();
  const step = t => {
    const e = (t - t0) / 1000;
    x.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of P) {
      p.vy += .45; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.globalAlpha = Math.max(0, 1 - e / 2.2); x.fillStyle = p.c;
      if (p.h) heart(p.s * 1.3); else x.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
      x.restore();
    }
    if (e < 2.3) requestAnimationFrame(step); else c.remove();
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
  if (from === to || reduce()) { el.textContent = to; return; }
  const t0 = performance.now(), d = 600;
  const f = t => { const p = Math.min(1, (t - t0) / d), e = 1 - Math.pow(1 - p, 3); el.textContent = Math.round(from + (to - from) * e); if (p < 1) requestAnimationFrame(f); };
  requestAnimationFrame(f);
}
