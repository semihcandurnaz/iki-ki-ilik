// Arkadaşlar: her cihazın kalıcı bir arkadaş kodu ve bir "posta kutusu" bağlantısı vardır.
// Arkadaşın uygulaması açıksa çevrimiçi görünür; "Oyna" deyince ona doğrudan davet gider, link göndermeye gerek kalmaz.
// Birlikte bir kez oynadığınız kişi otomatik olarak arkadaş listesine eklenir.
import { store } from './store.js';
import { lib, mkPeer, useLocal } from './net.js';
const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const BOX = 'asgim-kutu-';
export const myCode = (() => { let c = store.get('fcode', ''); if (!/^[A-Z2-9]{8}$/.test(c)) { c = ''; for (let i = 0; i < 8; i++) c += A[Math.floor(Math.random() * A.length)]; store.set('fcode', c); } return c; })();
export const fmt = c => String(c || '').replace(/^(.{4})(.{4})$/, '$1-$2');
export const parseCode = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);

export const list = () => store.get('friends', []);
const save = l => { store.set('friends', l); changed(); };
export const status = {};                    // kod -> 'on' | 'off' | '?'
let onChange = () => {}, onInvite = () => {}, onNote = () => {}, getName = () => '';
const changed = () => { try { onChange(); } catch (e) { console.error(e); } };

export function add(code, name = '', auto = false) {
  code = parseCode(code);
  if (code.length !== 8 || code === myCode) return false;
  const l = list(); const f = l.find(x => x.id === code);
  if (f) { if (name && f.name !== name) { f.name = name; save(l); } return 'var'; }
  l.unshift({ id: code, name: name || '', added: Date.now(), auto: !!auto });
  save(l);
  if (box && box.open) ping(code, true);
  return true;
}
export function remove(code) { save(list().filter(x => x.id !== code)); delete status[code]; }
export function touch(code) { const l = list(); const f = l.find(x => x.id === code); if (f) { f.last = Date.now(); save(l); } }

// ---------- posta kutusu ----------
let box = null, starting = false;
export async function start(opts) {
  ({ onChange = onChange, onInvite = onInvite, onNote = onNote, getName = getName } = opts || {});
  if (box || starting) return;
  starting = true;
  try { await lib(); } catch (e) { starting = false; return; }
  openBox();
  starting = false;
  setInterval(() => { if (document.visibilityState === 'visible') checkAll(); }, 30000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { revive(); setTimeout(checkAll, 1500); } });
}
function openBox() {
  const p = mkPeer(BOX + myCode); box = p;
  p.on('open', () => { checkAll(); setTimeout(checkAll, 5000); });
  p.on('connection', c => {
    c.on('data', m => incoming(c, m));
    c.on('error', () => {});
  });
  p.on('error', e => {
    if (e.type === 'peer-unavailable') { const id = (String(e.message).match(/asgim-kutu-([A-Z0-9]{8})/) || [])[1]; if (id) settle(id, 'off'); return; }
    if (e.type === 'unavailable-id') { setTimeout(() => { if (box === p) { try { p.destroy(); } catch (_) {} openBox(); } }, 4000); return; }
    if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) { setTimeout(revive, 4000); return; }
  });
  p.on('disconnected', () => setTimeout(revive, 1500));
}
function revive() { if (!box) return; if (box.destroyed) openBox(); else if (box.disconnected) { try { box.reconnect(); } catch (e) {} } }

function incoming(c, m) {
  if (!m || typeof m !== 'object') return;
  const from = parseCode(m.from), name = String(m.name || '').slice(0, 20);
  const reply = d => { try { c.send({ ...d, from: myCode, name: getName() }); } catch (e) {} };
  if (m.t === 'ping') {
    reply({ t: 'pong' });
    if (from.length === 8) { status[from] = 'on'; if (m.add) add(from, name, true); else { const f = list().find(x => x.id === from); if (f && name && f.name !== name) { f.name = name; save(list().map(x => x.id === from ? f : x)); } } changed(); }
    setTimeout(() => { try { c.close(); } catch (e) {} }, 800);
  } else if (m.t === 'invite') {
    if (from.length === 8) { status[from] = 'on'; add(from, name, true); }
    reply({ t: 'got' });
    try { onInvite({ from, name, code: String(m.code || '').toUpperCase().slice(0, 6) }); } catch (e) { console.error(e); }
    setTimeout(() => { try { c.close(); } catch (e) {} }, 800);
  } else if (m.t === 'decline') {
    try { onNote(`${name || 'Arkadaşın'} şu an oynayamıyor.`); } catch (e) {}
    setTimeout(() => { try { c.close(); } catch (e) {} }, 300);
  }
}

// ---------- giden ----------
const pending = {};
function settle(id, st) { status[id] = st; const p = pending[id]; if (p) { delete pending[id]; p.forEach(f => f(st)); } changed(); }
function talk(id, msg, wantReply) {
  return new Promise(res => {
    if (!box || !box.open) return res(null);
    let done = false;
    const fin = v => { if (done) return; done = true; clearTimeout(t); try { c.close(); } catch (e) {} res(v); };
    (pending[id] = pending[id] || []).push(st => { if (st === 'off') fin(null); });
    const c = box.connect(BOX + id, { reliable: true, serialization: 'json' });
    const t = setTimeout(() => fin(null), 9000);
    c.on('open', () => { try { c.send({ ...msg, from: myCode, name: getName() }); } catch (e) {} if (!wantReply) setTimeout(() => fin(true), 500); });
    c.on('data', m => { if (m && m.t === wantReply) { if (m.name) { const l = list(); const f = l.find(x => x.id === id); if (f && f.name !== m.name) { f.name = m.name; save(l); } } fin(m); } });
    c.on('error', () => fin(null));
  });
}
export async function ping(id, add = false) {
  if (status[id] !== 'on') { status[id] = '?'; changed(); }
  const r = await talk(id, { t: 'ping', add }, 'pong');
  status[id] = r ? 'on' : 'off'; changed();
  return !!r;
}
export function checkAll() { if (!box || !box.open) return; list().slice(0, 20).forEach((f, i) => setTimeout(() => ping(f.id), i * 300)); }
export async function invite(id, code) { const r = await talk(id, { t: 'invite', code }, 'got'); status[id] = r ? 'on' : 'off'; changed(); return !!r; }
export function decline(id) { return talk(id, { t: 'decline' }, null); }
export const ready = () => !!(box && box.open);
export const local = useLocal;
