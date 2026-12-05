// Yalnızca test ve geliştirme (?yerel=1): PeerJS'in kullandığımız kısmını aynı tarayıcıdaki sekmeler arasında
// BroadcastChannel ile taklit eder. Kopma denemeleri için: window.__agKes(true) ağı keser, (false) geri açar.
const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('asgim-fakepeer') : null;
const peers = new Map();       // bu sekmedeki eşler: id -> FakePeer
let down = false;
window.__agKes = v => { down = !!v; };
const rid = () => Math.random().toString(36).slice(2, 10);
function post(m) { if (!down && bc) bc.postMessage(m); }

class Emitter {
  constructor() { this._h = {}; }
  on(t, f) { (this._h[t] = this._h[t] || []).push(f); return this; }
  off(t) { delete this._h[t]; }
  _emit(t, ...a) { (this._h[t] || []).slice().forEach(f => { try { f(...a); } catch (e) { console.error(e); } }); }
}

class FakeConn extends Emitter {
  constructor(owner, remote, cid) { super(); this.owner = owner; this.peer = remote; this.cid = cid; this.open = false; }
  send(d) { if (!this.open) return; post({ k: 'data', to: this.peer, cid: this.cid, d: JSON.parse(JSON.stringify(d)) }); }
  close() { if (!this.open && this._closed) return; this._closed = true; this.open = false; post({ k: 'close', to: this.peer, cid: this.cid }); this.owner.conns.delete(this.cid); this._emit('close'); }
  _remoteClose() { if (this._closed) return; this._closed = true; this.open = false; this.owner.conns.delete(this.cid); this._emit('close'); }
}

export class FakePeer extends Emitter {
  constructor(id) {
    super();
    if (typeof id === 'object') id = null;
    this.id = id || 'anon-' + rid(); this.conns = new Map(); this.destroyed = false; this.disconnected = false; this.open = false;
    const nonce = rid(); this._nonce = nonce;
    peers.set(this.id + '#' + nonce, this);
    post({ k: 'claim', id: this.id, nonce });
    setTimeout(() => {
      if (this.destroyed) return;
      if (this._taken) { this._emit('error', { type: 'unavailable-id', message: 'ID "' + this.id + '" is taken' }); return; }
      if (down) { this._emit('error', { type: 'network', message: 'Lost connection to server.' }); return; }
      this.open = true; this._emit('open', this.id);
    }, 250);
  }
  connect(id) {
    const cid = rid(); const c = new FakeConn(this, id, cid); this.conns.set(cid, c);
    post({ k: 'conn', to: id, from: this.id, cid });
    setTimeout(() => { if (!c.open && !c._closed) { this.conns.delete(cid); c._closed = true; this._emit('error', { type: 'peer-unavailable', message: 'Could not connect to peer ' + id }); } }, 900);
    return c;
  }
  reconnect() { if (this.destroyed) return; this.disconnected = false; if (!down) { this.open = true; this._emit('open', this.id); } }
  disconnect() { this.disconnected = true; this.open = false; this._emit('disconnected'); }
  destroy() { if (this.destroyed) return; this.destroyed = true; this.open = false; for (const c of [...this.conns.values()]) c.close(); peers.delete(this.id + '#' + this._nonce); this._emit('close'); }
  _msg(m) {
    if (this.destroyed || this.disconnected) return;
    if (m.k === 'claim' && m.id === this.id && m.nonce !== this._nonce && this.open) post({ k: 'taken', id: this.id, nonce: m.nonce });
    else if (m.k === 'taken' && m.id === this.id && m.nonce === this._nonce) this._taken = true;
    else if (m.k === 'conn' && m.to === this.id && this.open) {
      const c = new FakeConn(this, m.from, m.cid); this.conns.set(m.cid, c); c.open = true;
      this._emit('connection', c);
      post({ k: 'acc', to: m.from, cid: m.cid, from: this.id });
      setTimeout(() => { if (!c._closed) c._emit('open'); }, 0);
    } else if (m.k === 'acc' && m.to === this.id) {
      const c = this.conns.get(m.cid); if (c && !c._closed) { c.open = true; c._emit('open'); }
    } else if (m.k === 'data' && m.to === this.id) {
      const c = this.conns.get(m.cid); if (c && c.open) c._emit('data', m.d);
    } else if (m.k === 'close' && m.to === this.id) {
      const c = this.conns.get(m.cid); if (c) c._remoteClose();
    }
  }
}
if (bc) bc.onmessage = e => { if (down) return; for (const p of [...peers.values()]) p._msg(e.data); };
