// Türkçe sözlük (TDK imla kılavuzundaki ~60 bin kelime). Kelime Zinciri'nde itirazı karara bağlar.
let set = null, loading = null;
const low = s => String(s).toLocaleLowerCase('tr-TR').trim().replace(/[âîû]/g, c => ({ 'â': 'a', 'î': 'i', 'û': 'u' })[c]);
export function loadDict() {
  if (set || loading) return loading || Promise.resolve(set);
  loading = fetch('data/sozluk.txt').then(r => r.ok ? r.text() : Promise.reject()).then(t => { set = new Set(t.split('\n')); return set; }).catch(() => { loading = null; return null; });
  return loading;
}
/** true: sözlükte var · false: yok · null: sözlük henüz yüklenmedi */
export function inDict(w) { return set ? set.has(low(w)) : null; }
