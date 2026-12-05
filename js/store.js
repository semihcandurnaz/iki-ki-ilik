// Cihazda kalıcı saklama. Test modunda (?yerel=1&kim=2) ikinci oyuncu ayrı bir alan kullanır.
const P = 'ikimiz-' + (new URLSearchParams(location.search).get('kim') || '').replace(/[^a-z0-9]/gi, '').slice(0, 4);
export const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(P + k)) ?? d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(P + k, JSON.stringify(v)); } catch (e) {} }
};
