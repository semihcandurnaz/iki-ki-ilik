// İki cihaz arası bağlantı: PeerJS (WebRTC) ve ücretsiz eşleştirme sunucusu.
// Dayanıklılık: kalp atışı ile kopma tespiti, otomatik yeniden bağlanma, uygulama öne gelince anında
// tazeleme, kopukken yapılan hamleleri sıraya alma. Aynı cihaz yeniden bağlanınca eski bağlantının yerini alır
// (eskiden "oda dolu" deyip oyundan atıyordu).
// ?yerel=1: aynı tarayıcının sekmeleri arasında sahte PeerJS (test).
import { store } from './store.js';
const PREFIX = 'ikimiz-oda-';
const handlers = {}; let status = () => {};
export const net = { role: null, code: null, connected: false, mode: null, state: 'yok', downSince: 0 };
export function on(type, fn) { (handlers[type] = handlers[type] || []).push(fn); }
export function onStatus(fn) { status = fn; }
function emit(msg) { (handlers[msg.t] || []).forEach(f => { try { f(msg); } catch (e) { console.error(e); } }); }
function setState(s) { net.state = s; try { status(s); } catch (e) { console.error(e); } }

export const newCode = () => { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 5; i++) s += A[Math.floor(Math.random() * A.length)]; return s; };
export const useLocal = () => new URLSearchParams(location.search).has('yerel');
if (typeof window !== 'undefined' && useLocal()) window.__net = net;
// cihaz kimliği: yeniden bağlanan cihazı tanımak için
export const deviceId = (() => { let d = store.get('did', ''); if (!d) { d = Math.random().toString(36).slice(2, 12); store.set('did', d); } return d; })();

// Bağlantı sunucuları: STUN + birden çok ücretsiz TURN (mobil operatör ağlarında doğrudan bağlantı kurulamazsa aktarır)
export const ICE = [
  { urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'turn:eu-0.turn.peerjs.com:3478', username: 'peerjs', credential: 'peerjsp' },
  { urls: 'turn:us-0.turn.peerjs.com:3478', username: 'peerjs', credential: 'peerjsp' },
  { urls: 'turn:openrelay.metered.ca:80', username: 'openrelayproject', credential: 'openrelayproject' },
  { urls: 'turn:openrelay.metered.ca:443?transport=tcp', username: 'openrelayproject', credential: 'openrelayproject' }];
let Fake = null;
export async function lib() {
  if (useLocal()) { if (!Fake) Fake = (await import('./fakepeer.js')).FakePeer; return; }
  if (typeof Peer !== 'undefined') return;
  await new Promise((res, rej) => { let n = 0; const t = setInterval(() => { if (typeof Peer !== 'undefined') { clearInterval(t); res(); } else if (++n > 60) { clearInterval(t); rej({ kod: 'lib' }); } }, 150); });
}
export function mkPeer(id) {
  if (useLocal()) return new Fake(id || null);
  const o = { debug: 0, config: { iceServers: ICE } };
  return id ? new Peer(id, o) : new Peer(o);
}

// ---------- oturum ----------
let peer = null, conn = null, lastRx = 0, closing = false, retryT = null, tries = 0, guestCid = null;
const queue = [];
const HB = 2500, DEAD = 10000;
function now() { return Date.now(); }

export function send(t, data = {}, { queue: q = false } = {}) {
  const m = { t, ...data };
  if (conn && conn.open && net.connected) { try { conn.send(m); return true; } catch (e) { console.warn(e); } }
  if (q) { queue.push(m); if (queue.length > 30) queue.shift(); }
  return false;
}
function flush() { while (queue.length && conn && conn.open) { try { conn.send(queue.shift()); } catch (e) { break; } } }

function up() {
  const was = net.connected; net.connected = true; net.downSince = 0; tries = 0; lastRx = now();
  setState('bagli'); flush();
  if (!was) emit({ t: '__connected' });
}
function down(reason) {
  if (closing) return;
  if (net.connected) { net.connected = false; net.downSince = now(); setState(net.role === 'host' ? 'bekliyor-geri' : 'yeniden'); emit({ t: '__disconnected', reason }); }
  if (net.role === 'guest') schedule();
}
function dropConn(c) { try { c && c.close(); } catch (e) {} }

function attach(c, isHostSide) {
  c.on('data', m => {
    if (c !== conn && !(isHostSide && m && m.t === '__hi')) return;
    lastRx = now();
    if (!m || typeof m !== 'object') return;
    if (m.t === '__hb') return;
    if (m.t === '__hi') return hostHi(c, m);
    if (m.t === '__ok') { if (c === conn) up(); return; }
    if (m.t === '__full') { closing = true; emit({ t: '__full' }); return; }
    if (m.t === '__end') { if (c === conn) emit({ t: '__end' }); return; }
    if (m.t === '__bye') { if (c === conn) { conn = null; dropConn(c); down('bye'); } return; }
    emit(m);
  });
  c.on('close', () => { if (c === conn) { conn = null; down('close'); } });
  c.on('error', e => console.warn('bağlantı', e));
}

// ---------- oda sahibi ----------
export async function host(code) {
  net.role = 'host'; net.code = code; net.mode = useLocal() ? 'yerel' : 'peer'; closing = false;
  await lib();
  setState('baglaniyor');
  await openHostPeer(true);
  setState('bekliyor');
}
function openHostPeer(first) {
  return new Promise((res, rej) => {
    const p = mkPeer(PREFIX + net.code); peer = p;
    let done = false;
    p.on('open', () => { if (!done) { done = true; res(); } });
    p.on('connection', c => {
      attach(c, true);
      // ilk mesaj (__hi) gelmezse 8 sn sonra kapat
      setTimeout(() => { if (c !== conn && c.open && !c._hi) dropConn(c); }, 8000);
    });
    p.on('error', e => {
      if (e.type === 'unavailable-id') { if (first && !done) { done = true; rej({ kod: 'dolu' }); } else setTimeout(() => { if (!closing && peer === p) { p.destroy(); openHostPeer(false).catch(() => {}); } }, 3000); return; }
      if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) { if (first && !done) { done = true; rej({ kod: 'ag' }); } else hostRevive(p); return; }
      console.warn(e);
    });
    p.on('disconnected', () => { if (!closing) hostRevive(p); });
  });
}
// eşleştirme sunucusuyla bağ koparsa (telefon uykudan döndüğünde sık olur) yeniden bağlan; olmazsa aynı kodla yeniden aç
function hostRevive(p) {
  if (closing || peer !== p) return;
  clearTimeout(retryT);
  retryT = setTimeout(() => {
    if (closing || peer !== p) return;
    if (p.destroyed) { openHostPeer(false).catch(() => {}); return; }
    try { p.reconnect(); } catch (e) { try { p.destroy(); } catch (_) {} openHostPeer(false).catch(() => {}); }
  }, 1500);
}
function hostHi(c, m) {
  c._hi = true;
  const stale = !conn || !conn.open || now() - lastRx > 6000 || !net.connected;
  if (stale || m.cid === guestCid) {
    if (conn && conn !== c) dropConn(conn);
    conn = c; guestCid = m.cid;
    try { c.send({ t: '__ok' }); } catch (e) {}
    up();
  } else {
    try { c.send({ t: '__full' }); } catch (e) {}
    setTimeout(() => dropConn(c), 400);
  }
}

// ---------- katılan ----------
export async function join(code) {
  net.role = 'guest'; net.code = code.toUpperCase(); net.mode = useLocal() ? 'yerel' : 'peer'; closing = false;
  await lib();
  setState('baglaniyor');
  await new Promise((res, rej) => {
    let settled = false;
    const fail = k => { if (!settled) { settled = true; rej({ kod: k }); } };
    const t = setTimeout(() => fail('yok'), 15000);
    on('__connected', () => { if (!settled) { settled = true; clearTimeout(t); res(); } });
    openGuestPeer(fail);
  });
}
function openGuestPeer(fail) {
  if (peer && !peer.destroyed) { try { peer.destroy(); } catch (e) {} }
  const p = mkPeer(null); peer = p;
  p.on('open', () => dial());
  p.on('error', e => {
    if (e.type === 'peer-unavailable') { if (fail && !net.downSince && !net.connected) fail('yok'); else schedule(); return; }
    if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) { if (fail && !net.downSince && !net.connected) fail('ag'); else schedule(); return; }
    console.warn(e);
  });
  p.on('disconnected', () => { if (!closing && peer === p) { try { p.reconnect(); } catch (e) { schedule(); } } });
}
function dial() {
  if (closing || !peer || peer.destroyed) return;
  if (conn) { const old = conn; conn = null; dropConn(old); }
  const c = peer.connect(PREFIX + net.code, { reliable: true, serialization: 'json' });
  conn = c; attach(c, false);
  c.on('open', () => { try { c.send({ t: '__hi', cid: deviceId }); } catch (e) {} });
}
// yeniden deneme: 1.5 sn, sonra yavaş yavaş 6 sn'ye kadar
function schedule() {
  if (closing || net.role !== 'guest' || net.connected) return;
  clearTimeout(retryT);
  const wait = Math.min(6000, 1500 + tries * 1000); tries++;
  retryT = setTimeout(() => {
    if (closing || net.connected) return;
    if (!peer || peer.destroyed) openGuestPeer(null);
    else if (peer.disconnected) { try { peer.reconnect(); } catch (e) { openGuestPeer(null); } }
    else dial();
    schedule();
  }, wait);
}
/** Elle "yeniden bağlan" ya da uygulama öne geldiğinde */
export function wake() {
  if (closing || !net.role) return;
  if (net.connected) { send('__hb'); return; }
  tries = 0;
  if (net.role === 'guest') { clearTimeout(retryT); retryT = null; if (!peer || peer.destroyed) openGuestPeer(null); else if (peer.disconnected) { try { peer.reconnect(); } catch (e) { openGuestPeer(null); } } else dial(); schedule(); }
  else if (peer) { if (peer.destroyed) openHostPeer(false).catch(() => {}); else if (peer.disconnected) { try { peer.reconnect(); } catch (e) {} } }
}
export const rejoin = wake;
// sayfa kapanırken/yenilenirken karşı tarafa haber ver: 10 sn beklemeden hemen yeniden bağlanır
addEventListener('pagehide', () => { if (!closing && conn && conn.open) { try { conn.send({ t: '__bye' }); } catch (e) {} } });
export function leave() { if (!closing && conn && conn.open) { try { conn.send({ t: '__end' }); } catch (e) {} } closing = true; clearTimeout(retryT); try { conn && conn.close(); } catch (e) {} try { peer && peer.destroy(); } catch (e) {} conn = null; peer = null; net.connected = false; net.role = null; }

// kalp atışı ve kopma tespiti (WebRTC kapanışı bazen hiç haber vermez)
setInterval(() => {
  if (!net.role || closing) return;
  if (conn && conn.open) { try { conn.send({ t: '__hb' }); } catch (e) {} }
  if (net.connected && now() - lastRx > DEAD) { const c = conn; conn = null; dropConn(c); down('sessiz'); }
}, HB);
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') wake(); });
if (typeof window !== 'undefined') { window.addEventListener('online', wake); window.addEventListener('focus', wake); }
