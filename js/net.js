// İki cihaz arası bağlantı: PeerJS (WebRTC) ve ücretsiz eşleştirme sunucusu.
// Dayanıklılık: kalp atışı ile kopma tespiti, otomatik yeniden bağlanma, uygulama öne gelince anında
// tazeleme, kopukken yapılan hamleleri sıraya alma. Aynı cihaz yeniden bağlanınca eski bağlantının yerini alır
// (eskiden "oda dolu" deyip oyundan atıyordu).
// ?yerel=1: aynı tarayıcının sekmeleri arasında sahte PeerJS (test).
import { store } from './store.js';
import * as R from './relay.js';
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

// ---------- yedek yol (aktarma sunucusu) ----------
// Doğrudan bağlantının yanında aynı mesajlar bir aktarma sunucusundan da gidebilir. Bu "bağlantı" PeerJS
// bağlantısıyla aynı arayüze sahiptir (on/send/close/open), böylece oturum mantığı ikisini aynı şekilde kullanır.
class RConn {
  constructor(topic, cid) { this.topic = topic; this._cid = cid; this.open = true; this.relay = true; this.ev = {}; }
  on(e, f) { (this.ev[e] = this.ev[e] || []).push(f); }
  fire(e, a) { (this.ev[e] || []).forEach(f => { try { f(a); } catch (err) { console.error(err); } }); }
  send(m) { if (!this.open || !R.publish(this.topic, { c: deviceId, m })) throw new Error('aktarma yok'); }
  close() { if (!this.open) return; this.open = false; this.fire('close'); }
}
const isRelay = c => !!(c && c.relay);
const useRelay = () => !useLocal();
let unsubs = [];
function relayOff() { unsubs.forEach(f => f()); unsubs = []; }

// ---------- oturum ----------
let peer = null, conn = null, lastRx = 0, closing = false, retryT = null, tries = 0, guestCid = null;
const queue = [];
const HB = 2500, DEAD = 10000;
const hostRelays = new Map();          // oda sahibi: konuk cihaz kimliği -> aktarma bağlantısı
let guestRc = null, cands = [];         // konuk: aktarma bağlantısı ve denenen bağlantılar
function now() { return Date.now(); }

export function send(t, data = {}, { queue: q = false } = {}) {
  const m = { t, ...data };
  if (conn && conn.open && net.connected) {
    try { conn.send(m); return true; } catch (e) {
      // seçili yol çalışmıyorsa diğerini dene
      const alt = fallback(conn);
      if (alt) { conn = alt; try { alt.send(m); return true; } catch (_) {} }
    }
  }
  if (q) { queue.push(m); if (queue.length > 30) queue.shift(); }
  return false;
}
function flush() { while (queue.length && conn && conn.open) { try { conn.send(queue[0]); queue.shift(); } catch (e) { break; } } }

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
// seçili yol koparsa öbür açık yola geç (doğrudan bağlantı düşünce aktarma, ya da tersi)
function fallback(c) {
  if (net.role === 'host') { const r = hostRelays.get(guestCid); return r && r.open && r !== c && R.up() ? r : null; }
  if (guestRc && guestRc.open && guestRc !== c && R.up()) return guestRc;
  const p = cands.find(x => x !== c && x.open && !isRelay(x) && x._ok);
  return p || null;
}
function attach(c, isHostSide) {
  c.on('data', m => {
    if (!m || typeof m !== 'object') return;
    if (isHostSide) {
      if (m.t === '__hi') { lastRx = now(); return hostHi(c, m); }
      if (c !== conn && !(c._cid && c._cid === guestCid && c._hi)) return;   // aynı partnerin öbür yolu da geçerli
    } else {
      if (c !== conn && !cands.includes(c)) return;
      if (m.t === '__ok') { lastRx = now(); return choose(c); }
      if (m.t === '__full') { closing = true; emit({ t: '__full' }); return; }
      if (c !== conn && !c._ok) return;
    }
    lastRx = now();
    if (m.t === '__hb') return;
    if (m.t === '__end') { emit({ t: '__end' }); return; }
    if (m.t === '__bye') { const was = conn; conn = null; if (was && !isRelay(was)) dropConn(was); down('bye'); return; }
    emit(m);
  });
  c.on('close', () => {
    cands = cands.filter(x => x !== c);
    if (c !== conn) return;
    const alt = fallback(c);
    if (alt && net.connected) { conn = alt; return; }
    conn = null; down('close');
  });
  c.on('error', e => console.warn('bağlantı', e));
}

// ---------- oda sahibi ----------
export async function host(code) {
  net.role = 'host'; net.code = code; net.mode = useLocal() ? 'yerel' : 'peer'; closing = false;
  hostRelays.clear(); relayOff();
  if (useRelay()) {
    R.start();
    unsubs.push(R.subscribe('oda/' + code + '/h', p => {
      if (!p || !p.c || !p.m || closing || net.role !== 'host') return;
      let rc = hostRelays.get(p.c);
      if (!rc || !rc.open) {
        rc = new RConn('oda/' + code + '/g/' + p.c, p.c); hostRelays.set(p.c, rc); attach(rc, true);
        rc.on('close', () => { if (hostRelays.get(p.c) === rc) hostRelays.delete(p.c); });
      }
      rc.fire('data', p.m);
    }));
  }
  setState('baglaniyor');
  // doğrudan bağlantı sunucusu (PeerJS) ve aktarma sunucusu birlikte denenir; biri yeterli
  const relayReady = useRelay() ? R.whenUp(9000) : Promise.resolve(false);
  let libOk = true;
  try { await lib(); } catch (e) { libOk = false; }
  if (libOk) {
    try {
      await Promise.race([openHostPeer(true), new Promise((_, rej) => setTimeout(() => rej({ kod: 'ag' }), 12000))]);
    } catch (e) {
      if (e && e.kod === 'dolu') { relayOff(); throw e; }
      if (!(await relayReady)) { relayOff(); throw e; }
      // PeerJS'e ulaşılamadı ama aktarma çalışıyor: oda açılır, PeerJS arka planda yeniden denenir
      setTimeout(() => { if (!closing && net.role === 'host' && (!peer || peer.destroyed || !peer.open)) openHostPeer(false).catch(() => {}); }, 5000);
    }
  } else if (!(await relayReady)) { relayOff(); throw { kod: 'lib' }; }
  setState('bekliyor');
}
function openHostPeer(first) {
  return new Promise((res, rej) => {
    if (peer && peer !== null && !peer.destroyed && net.role === 'host' && !first) { try { peer.destroy(); } catch (e) {} }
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
  c._hi = true; c._cid = m.cid;
  const stale = !conn || !conn.open || now() - lastRx > 6000 || !net.connected;
  if (stale || m.cid === guestCid) {
    // aynı partner: doğrudan bağlantı açıksa onu koru, aktarma yolunu yedek tut
    const keepDirect = !stale && conn && conn !== c && conn.open && !isRelay(conn) && isRelay(c) && conn._cid === m.cid;
    if (!keepDirect) {
      const old = conn; conn = c;
      if (old && old !== c && !(isRelay(old) && old._cid === m.cid)) dropConn(old);
    }
    guestCid = m.cid;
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
  relayOff(); guestRc = null; cands = [];
  if (useRelay()) {
    R.start();
    unsubs.push(R.subscribe('oda/' + net.code + '/g/' + deviceId, p => { if (p && p.m && guestRc && guestRc.open) guestRc.fire('data', p.m); }));
    unsubs.push(R.onChange(u => { if (u && net.role === 'guest' && !net.connected && !closing) dialRelay(); }));
  }
  setState('baglaniyor');
  const t0 = now();
  let peerMissing = false, libFailed = false;
  // doğrudan yol bileşeni (PeerJS) beklenmeden aktarma yolu hemen denenir
  lib().then(() => { if (!closing && net.role === 'guest' && !net.connected) openGuestPeer(k => { if (k === 'yok') peerMissing = true; }); }, () => { libFailed = true; });
  try {
    await new Promise((res, rej) => {
      let settled = false;
      const fin = (ok, k) => { if (settled) return; settled = true; clearInterval(iv); ok ? res() : rej({ kod: k }); };
      on('__connected', () => fin(true));
      // oda yoksa: doğrudan yol "yok" der ve aktarma yolundan da cevap gelmez
      const iv = setInterval(() => {
        if (net.connected) return fin(true);
        const t = now() - t0;
        if (peerMissing && t > 10000 && (!useRelay() || R.up())) return fin(false, 'yok');
        if (libFailed && !useRelay()) return fin(false, 'lib');
        if (t > 22000) fin(false, (useRelay() && R.up()) || (peer && peer.open) ? 'yok' : libFailed ? 'lib' : 'ag');
      }, 500);
      dialRelay();
    });
  } catch (e) { leave(); throw e; }
}
function openGuestPeer(note) {
  if (peer && !peer.destroyed) { try { peer.destroy(); } catch (e) {} }
  let p;
  try { p = mkPeer(null); } catch (e) { return; }
  peer = p;
  p.on('open', () => dialPeer());
  p.on('error', e => {
    if (e.type === 'peer-unavailable') { if (note && !net.connected) note('yok'); if (net.downSince) schedule(); return; }
    if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) { if (net.downSince) schedule(); return; }
    console.warn(e);
  });
  p.on('disconnected', () => { if (!closing && peer === p) { try { p.reconnect(); } catch (e) { schedule(); } } });
}
function hello(c) { try { c.send({ t: '__hi', cid: deviceId }); } catch (e) {} }
function dialPeer() {
  if (closing || !peer || peer.destroyed || !peer.open) return;
  cands.filter(x => !isRelay(x) && !x._ok).forEach(x => { if (x !== conn) dropConn(x); });
  const c = peer.connect(PREFIX + net.code, { reliable: true, serialization: 'json' });
  cands.push(c); attach(c, false);
  c.on('open', () => hello(c));
}
function dialRelay() {
  if (closing || !useRelay() || net.role !== 'guest' || !R.up()) return;
  if (!guestRc || !guestRc.open) { guestRc = new RConn('oda/' + net.code + '/h', null); cands.push(guestRc); attach(guestRc, false); }
  hello(guestRc);
}
function dial() { dialRelay(); dialPeer(); }
// oda sahibi "tamam" dedi: bu yolu kullan (doğrudan bağlantı varsa onu tercih et)
function choose(c) {
  c._ok = true;
  if (!cands.includes(c)) cands.push(c);
  if (!(conn && conn !== c && conn.open && net.connected && !isRelay(conn) && isRelay(c))) conn = c;
  up();
}
// yeniden deneme: 1.5 sn, sonra yavaş yavaş 6 sn'ye kadar
function schedule() {
  if (closing || net.role !== 'guest' || net.connected) return;
  clearTimeout(retryT);
  const wait = Math.min(6000, 1500 + tries * 1000); tries++;
  retryT = setTimeout(() => {
    if (closing || net.connected) return;
    dialRelay();
    if (!peer || peer.destroyed) openGuestPeer(null);
    else if (peer.disconnected) { try { peer.reconnect(); } catch (e) { openGuestPeer(null); } }
    else dialPeer();
    schedule();
  }, wait);
}
/** Elle "yeniden bağlan" ya da uygulama öne geldiğinde */
export function wake() {
  if (closing || !net.role) return;
  if (useRelay()) R.kick();
  if (net.connected) { send('__hb'); return; }
  tries = 0;
  if (net.role === 'guest') { clearTimeout(retryT); retryT = null; dialRelay(); if (!peer || peer.destroyed) openGuestPeer(null); else if (peer.disconnected) { try { peer.reconnect(); } catch (e) { openGuestPeer(null); } } else dialPeer(); schedule(); }
  else if (peer) { if (peer.destroyed) openHostPeer(false).catch(() => {}); else if (peer.disconnected) { try { peer.reconnect(); } catch (e) {} } }
}
export const rejoin = wake;
// sayfa kapanırken/yenilenirken karşı tarafa haber ver: 10 sn beklemeden hemen yeniden bağlanır
addEventListener('pagehide', () => { if (!closing && conn && conn.open) { try { conn.send({ t: '__bye' }); } catch (e) {} } });
export function leave() {
  if (!closing && conn && conn.open) { try { conn.send({ t: '__end' }); } catch (e) {} }
  closing = true; clearTimeout(retryT);
  try { conn && conn.close(); } catch (e) {} try { peer && peer.destroy(); } catch (e) {}
  hostRelays.forEach(r => { try { r.close(); } catch (e) {} }); hostRelays.clear();
  try { guestRc && guestRc.close(); } catch (e) {} guestRc = null; cands = [];
  relayOff();
  conn = null; peer = null; net.connected = false; net.role = null;
}

// kalp atışı ve kopma tespiti (WebRTC kapanışı bazen hiç haber vermez)
setInterval(() => {
  if (!net.role || closing) return;
  if (conn && conn.open) { try { conn.send({ t: '__hb' }); } catch (e) {} }
  if (net.connected && now() - lastRx > DEAD) { const c = conn; conn = null; dropConn(c); down('sessiz'); }
}, HB);
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') wake(); });
if (typeof window !== 'undefined') { window.addEventListener('online', wake); window.addEventListener('focus', wake); }
