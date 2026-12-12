// Yedek bağlantı yolu: doğrudan (WebRTC) bağlantı kurulamayınca mesajlar bir aktarma sunucusu üzerinden gider.
// Mobil operatörler (CGNAT) ve bazı Wi-Fi ağları telefonlar arası doğrudan bağlantıyı engeller; o zaman
// PeerJS hiç bağlanamıyordu. Burada küçük bir MQTT (WebSocket üzerinden, şifreli) istemcisi var:
// aynı anda birden çok ücretsiz sunucuya bağlanır, mesajı hepsine yollar, gelen kopyaları ayıklar.
// Hiçbir sunucu tek başına zorunlu değil: biri çökse diğerleri işi görür.
const BROKERS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
  'wss://test.mosquitto.org:8081/mqtt',
];
const ROOT = 'asgim/v2/';
const enc = new TextEncoder(), dec = new TextDecoder();

const str = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
const remLen = n => { const o = []; do { let d = n % 128; n = Math.floor(n / 128); if (n > 0) d |= 128; o.push(d); } while (n > 0); return o; };
const pkt = (type, body) => { const h = [type, ...remLen(body.length)]; const u = new Uint8Array(h.length + body.length); u.set(h, 0); u.set(body, h.length); return u; };

const subs = new Map();          // konu -> Set(fn)
const seen = new Map();          // mesaj anahtarı -> zaman (kopyaları ayıkla)
let started = false;
const watchers = new Set();
const changed = () => watchers.forEach(f => { try { f(up()); } catch (e) { console.error(e); } });

class Link {
  constructor(url) { this.url = url; this.ok = false; this.buf = new Uint8Array(0); this.pid = 1; this.wait = 0; this.open(); }
  open() {
    clearTimeout(this.rt);
    let ws;
    try { ws = new WebSocket(this.url, ['mqtt']); } catch (e) { this.retry(); return; }
    this.ws = ws; ws.binaryType = 'arraybuffer';
    const to = setTimeout(() => { if (!this.ok) { try { ws.close(); } catch (e) {} } }, 9000);
    ws.onopen = () => {
      const id = 'asgim' + Math.random().toString(36).slice(2, 12);
      // CONNECT: MQTT 3.1.1, temiz oturum, 30 sn canlı tutma
      ws.send(pkt(0x10, [...str('MQTT'), 4, 2, 0, 30, ...str(id)]));
    };
    ws.onmessage = e => { if (this.ws === ws) this.data(new Uint8Array(e.data)); };
    ws.onerror = () => {};
    ws.onclose = () => {
      clearTimeout(to); clearInterval(this.ping);
      if (this.ws !== ws) return;
      const was = this.ok; this.ok = false; this.buf = new Uint8Array(0);
      if (was) changed();
      this.retry();
    };
  }
  retry() { clearTimeout(this.rt); this.wait = Math.min(15000, this.wait ? this.wait * 1.7 : 1000); this.rt = setTimeout(() => this.open(), this.wait); }
  kick() { if (this.ok) return; this.wait = 0; if (this.ws && this.ws.readyState === 0) return; try { this.ws && this.ws.close(); } catch (e) {} this.open(); }
  raw(u) { try { if (this.ws && this.ws.readyState === 1) { this.ws.send(u); return true; } } catch (e) {} return false; }
  data(chunk) {
    const b = new Uint8Array(this.buf.length + chunk.length); b.set(this.buf, 0); b.set(chunk, this.buf.length);
    let o = 0;
    while (b.length - o >= 2) {
      let len = 0, mul = 1, i = o + 1, ok = false;
      for (; i < b.length && i < o + 5; i++) { len += (b[i] & 127) * mul; mul *= 128; if (!(b[i] & 128)) { ok = true; break; } }
      if (!ok) break;
      const start = i + 1;
      if (b.length < start + len) break;
      this.handle(b[o] >> 4, b[o] & 15, b.subarray(start, start + len));
      o = start + len;
    }
    this.buf = b.slice(o);
  }
  handle(type, flags, body) {
    if (type === 2) {                                   // CONNACK
      if (body[1] !== 0) { try { this.ws.close(); } catch (e) {} return; }
      this.ok = true; this.wait = 0;
      for (const t of subs.keys()) this.sub(t);
      clearInterval(this.ping);
      this.ping = setInterval(() => this.raw(new Uint8Array([0xC0, 0])), 20000);
      changed();
    } else if (type === 3) {                            // PUBLISH
      const tl = (body[0] << 8) | body[1];
      const topic = dec.decode(body.subarray(2, 2 + tl));
      let p = 2 + tl; if ((flags >> 1) & 3) p += 2;
      deliver(topic, dec.decode(body.subarray(p)));
    }
  }
  // konu adları ROOT olmadan verilir
  sub(t) { if (!this.ok) return; const id = (this.pid = (this.pid % 65000) + 1); this.raw(pkt(0x82, [id >> 8, id & 255, ...str(ROOT + t), 0])); }
  unsub(t) { if (!this.ok) return; const id = (this.pid = (this.pid % 65000) + 1); this.raw(pkt(0xA2, [id >> 8, id & 255, ...str(ROOT + t)])); }
  pub(t, s) { if (!this.ok) return false; const ts = str(ROOT + t), p = enc.encode(s); const body = new Uint8Array(ts.length + p.length); body.set(ts, 0); body.set(p, ts.length); return this.raw(pkt(0x30, body)); }
}
let links = [];

function deliver(topic, text) {
  const key = topic.startsWith(ROOT) ? topic.slice(ROOT.length) : null;
  const fns = key && subs.get(key);
  if (!fns || !fns.size) return;
  let m; try { m = JSON.parse(text); } catch (e) { return; }
  if (!m || typeof m !== 'object') return;
  if (m.k) { if (seen.has(m.k)) return; seen.set(m.k, Date.now()); if (seen.size > 600) { const lim = Date.now() - 60000; for (const [k, t] of seen) if (t < lim) seen.delete(k); } }
  fns.forEach(f => { try { f(m.d); } catch (e) { console.error(e); } });
}

/** Sunuculara bağlanmaya başla (bir kez yeter). */
export function start() {
  if (started) return;
  started = true;
  links = BROKERS.map(u => new Link(u));
  if (typeof window !== 'undefined') {
    window.addEventListener('online', kick);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') kick(); });
  }
}
/** Kopuk sunuculara hemen yeniden bağlan (uygulama öne gelince, internet geri gelince). */
export function kick() { links.forEach(l => l.kick()); }
export const up = () => links.some(l => l.ok);
export function onChange(fn) { watchers.add(fn); return () => watchers.delete(fn); }
/** En fazla ms kadar bekle; en az bir sunucu bağlanırsa true. */
export function whenUp(ms) {
  if (up()) return Promise.resolve(true);
  return new Promise(res => { const t = setTimeout(() => { off(); res(up()); }, ms); const off = onChange(u => { if (u) { clearTimeout(t); off(); res(true); } }); });
}
export function subscribe(topic, fn) {
  let s = subs.get(topic);
  if (!s) { s = new Set(); subs.set(topic, s); links.forEach(l => l.sub(topic)); }
  s.add(fn);
  return () => { const x = subs.get(topic); if (!x) return; x.delete(fn); if (!x.size) { subs.delete(topic); links.forEach(l => l.unsub(topic)); } };
}
/** Bağlı tüm sunuculara gönder; en az birine gittiyse true. */
export function publish(topic, data) {
  const s = JSON.stringify({ k: Math.random().toString(36).slice(2, 12) + Date.now().toString(36), d: data });
  let any = false;
  links.forEach(l => { if (l.pub(topic, s)) any = true; });
  return any;
}
