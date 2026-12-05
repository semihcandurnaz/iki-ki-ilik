// Türkçe ek uyumu: isimlere doğru ek getirir (Semih'te, Gökçe'de, Ali'ye, Ayşe'nin, Can'ı…).
const BACK = 'aıou', FRONT = 'eiöü', VOW = BACK + FRONT;
const HARD = 'fstkçşhp';
const low = s => String(s || '').toLocaleLowerCase('tr-TR');
function lastVowel(w) { const s = low(w); for (let i = s.length - 1; i >= 0; i--) if (VOW.includes(s[i])) return s[i]; return 'e'; }
const endsVowel = w => VOW.includes(low(w).slice(-1));
const two = w => BACK.includes(lastVowel(w)) ? 'a' : 'e';
const four = w => ({ a: 'ı', ı: 'ı', e: 'i', i: 'i', o: 'u', u: 'u', ö: 'ü', ü: 'ü' })[lastVowel(w)];
const hard = w => HARD.includes(low(w).slice(-1));

/** bulunma: Semih'te, Gökçe'de */
export const loc = w => `${w}'${hard(w) ? 't' : 'd'}${two(w)}`;
/** yönelme: Semih'e, Gökçe'ye */
export const dat = w => `${w}'${endsVowel(w) ? 'y' : ''}${two(w)}`;
/** belirtme: Semih'i, Gökçe'yi */
export const acc = w => `${w}'${endsVowel(w) ? 'y' : ''}${four(w)}`;
/** ilgi: Semih'in, Gökçe'nin */
export const gen = w => `${w}'${endsVowel(w) ? 'n' : ''}${four(w)}n`;
/** ayrılma: Semih'ten, Gökçe'den */
export const abl = w => `${w}'${hard(w) ? 't' : 'd'}${two(w)}n`;
