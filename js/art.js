// Oyun görselleri (SVG): lobi kartları, açılış ekranı ve "Nasıl oynanır" pencereleri için.
// Renkler: lila (oyuncu 1), pembe (oyuncu 2), sarı vurgu. Parçalar CSS ile hafifçe canlandırılır (.a-*).
const L = '#8b5cf6', P = '#ec4899', Y = '#f59e0b', I = '#3b1d3a', W = '#ffffff', S = '#fce7f3', V = '#ede9fe';

export const ART = {
  xox: `<svg viewBox="0 0 120 90" aria-hidden="true"><rect x="22" y="6" width="76" height="76" rx="14" fill="${W}"/>
   <path d="M47 12v64M73 12v64M28 37h64M28 63h64" stroke="${V}" stroke-width="4" stroke-linecap="round"/>
   <g class="a-pop" stroke="${L}" stroke-width="6" stroke-linecap="round"><path d="M31 18l10 10M41 18L31 28"/><path d="M57 44l10 10M67 44L57 54"/></g>
   <g class="a-pop2" fill="none" stroke="${P}" stroke-width="6"><circle cx="86" cy="23" r="6.5"/><circle cx="36" cy="72" r="6.5"/></g>
   <g class="a-pop3" stroke="${L}" stroke-width="6" stroke-linecap="round"><path d="M81 66l10 10M91 66L81 76"/></g>
   <path class="a-draw" d="M30 17L90 77" stroke="${Y}" stroke-width="5" stroke-linecap="round" opacity=".9"/></svg>`,
  c4: `<svg viewBox="0 0 120 90" aria-hidden="true"><rect x="14" y="16" width="92" height="70" rx="12" fill="${L}"/>
   ${[0, 1, 2, 3, 4].map(c => [0, 1, 2, 3].map(r => `<circle cx="${26 + c * 17}" cy="${28 + r * 16}" r="6.5" fill="${W}" opacity=".95"/>`).join('')).join('')}
   <circle cx="26" cy="76" r="6.5" fill="${P}"/><circle cx="43" cy="76" r="6.5" fill="${Y}"/><circle cx="43" cy="60" r="6.5" fill="${P}"/>
   <circle cx="60" cy="76" r="6.5" fill="${Y}"/><circle cx="60" cy="60" r="6.5" fill="${Y}"/><circle cx="60" cy="44" r="6.5" fill="${P}"/>
   <circle cx="77" cy="76" r="6.5" fill="${Y}"/><circle cx="77" cy="60" r="6.5" fill="${Y}"/><circle cx="77" cy="44" r="6.5" fill="${Y}"/>
   <circle class="a-drop" cx="77" cy="28" r="6.5" fill="${P}"/></svg>`,
  rps: `<svg viewBox="0 0 120 90" aria-hidden="true"><circle cx="30" cy="48" r="22" fill="${V}"/><circle cx="90" cy="48" r="22" fill="${S}"/>
   <g class="a-shake"><path d="M17 50c0-9 6-15 14-15s13 5 13 13-6 15-14 15-13-4-13-13z" fill="#a8a29e"/><path d="M22 45c3-3 8-4 12-1" stroke="#78716c" stroke-width="2.5" fill="none" stroke-linecap="round"/></g>
   <g class="a-shake2"><rect x="79" y="31" width="22" height="30" rx="3" fill="${W}" stroke="${P}" stroke-width="2.5"/><path d="M84 40h12M84 46h12M84 52h8" stroke="${P}" stroke-width="2.5" stroke-linecap="round"/></g>
   <g class="a-pop" transform="translate(60 16)"><circle r="12" fill="${Y}"/><path d="M-5 -3l9 -5M-5 3l9 5" stroke="${W}" stroke-width="2.6" stroke-linecap="round"/><circle cx="-6" cy="-4" r="2.6" fill="none" stroke="${W}" stroke-width="2"/><circle cx="-6" cy="4" r="2.6" fill="none" stroke="${W}" stroke-width="2"/></g>
   <text x="60" y="56" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="800" font-size="13" fill="${I}">VS</text></svg>`,
  draw: `<svg viewBox="0 0 120 90" aria-hidden="true"><path d="M30 84l12-26M90 84L78 58M60 84V60" stroke="#b45309" stroke-width="4" stroke-linecap="round"/>
   <rect x="22" y="8" width="76" height="54" rx="6" fill="${W}" stroke="${V}" stroke-width="3"/>
   <path class="a-draw" d="M60 50s-18-10-18-21a9 9 0 0 1 18-4 9 9 0 0 1 18 4c0 11-18 21-18 21z" fill="none" stroke="${P}" stroke-width="4" stroke-linejoin="round"/>
   <g class="a-pencil"><path d="M92 20l10-10 6 6-10 10z" fill="${Y}"/><path d="M92 20l-4 10 10-4z" fill="#fde68a"/><path d="M88 30l1.6-4 2.4 2.4z" fill="${I}"/></g>
   <g class="a-pop2"><rect x="4" y="4" width="22" height="18" rx="9" fill="${L}"/><text x="15" y="18" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="800" font-size="13" fill="${W}">?</text></g></svg>`,
  chain: `<svg viewBox="0 0 120 90" aria-hidden="true">
   ${['K', 'A', 'L', 'P'].map((ch, i) => `<g class="a-tile" style="--d:${i * 0.12}s"><rect x="${8 + i * 27}" y="${30 + (i % 2) * 8}" width="22" height="24" rx="6" fill="${i % 2 ? P : L}"/><text x="${19 + i * 27}" y="${47 + (i % 2) * 8}" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="800" font-size="15" fill="${W}">${ch}</text></g>`).join('')}
   <path d="M30 42h5M57 46h5M84 42h5" stroke="${Y}" stroke-width="4" stroke-linecap="round"/>
   <g class="a-pop3"><circle cx="104" cy="22" r="11" fill="${W}" stroke="${Y}" stroke-width="3"/><path d="M104 15v7l5 3" stroke="${I}" stroke-width="2.5" fill="none" stroke-linecap="round"/></g></svg>`,
  about: `<svg viewBox="0 0 120 90" aria-hidden="true"><rect x="10" y="10" width="40" height="70" rx="9" fill="${L}"/><rect x="14" y="17" width="32" height="54" rx="5" fill="${W}"/>
   <rect x="70" y="10" width="40" height="70" rx="9" fill="${P}"/><rect x="74" y="17" width="32" height="54" rx="5" fill="${W}"/>
   <path d="M20 30h20M20 38h14" stroke="${V}" stroke-width="4" stroke-linecap="round"/><rect x="19" y="48" width="22" height="9" rx="4" fill="${L}"/>
   <path d="M80 30h20M80 38h14" stroke="${S}" stroke-width="4" stroke-linecap="round"/><rect x="79" y="48" width="22" height="9" rx="4" fill="${P}"/>
   <path class="a-dash" d="M50 45h20" stroke="${Y}" stroke-width="3" stroke-dasharray="3 4" stroke-linecap="round"/>
   <path class="a-beat" d="M60 32s-8-4.6-8-9.4a4 4 0 0 1 8-1.6 4 4 0 0 1 8 1.6c0 4.8-8 9.4-8 9.4z" fill="${P}"/></svg>`,
  wyr: `<svg viewBox="0 0 120 90" aria-hidden="true"><g class="a-tiltl"><rect x="8" y="14" width="44" height="60" rx="12" fill="${V}" stroke="${L}" stroke-width="3"/>
   <text x="30" y="52" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="800" font-size="26" fill="${L}">A</text></g>
   <g class="a-tiltr"><rect x="68" y="14" width="44" height="60" rx="12" fill="${S}" stroke="${P}" stroke-width="3"/>
   <text x="90" y="52" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="800" font-size="26" fill="${P}">B</text></g>
   <circle cx="60" cy="44" r="11" fill="${Y}"/><text x="60" y="48.5" text-anchor="middle" font-family="Inter,sans-serif" font-weight="800" font-size="10" fill="${W}">ya da</text></svg>`
};

/** Nasıl oynanır: kısa adımlar (ilk açılışta ve "?" düğmesinde gösterilir) */
export const HOWTO = {
  xox: ['Sırayla boş karelere dokunun. Biriniz X, diğeriniz O.', 'Üç işaretini düz, dikey ya da çapraz bir sıraya ilk dizen kazanır.', 'Her turda başlayan oyuncu değişir.'],
  c4: ['Sırası gelen, taşını bırakmak istediği sütuna dokunur; taş en alta düşer.', 'Dört taşını yan yana, üst üste ya da çapraz dizen kazanır.', 'Rakibin dizmek üzereyse önünü kesmeyi unutma!'],
  rps: ['İkiniz de aynı anda gizlice Taş, Kağıt ya da Makas seçin.', 'Taş makası, makas kağıdı, kağıt taşı yener.', 'İlk 3 eli alan maçı kazanır.'],
  draw: ['Çizen, üç kelimeden birini seçer: kolay, orta ya da zor.', 'Kelimeyi çizer; diğeri ekrandaki çizimi görüp tahminini yazar. Yazı ve harf çizmek yok!', 'Bilinirse ikiniz de puan alırsınız. Zor kelime daha çok puan getirir.'],
  chain: ['Ekrandaki son kelimenin son harfiyle başlayan yeni bir kelime yazın.', 'Her kelime için 10 saniyeniz var; süre dolunca diğeri kazanır.', 'Kelime TDK sözlüğünde yoksa "İtiraz et" ile geçersiz saydırabilirsiniz.'],
  about: ['Sorular sırayla ikinizden biri hakkındadır.', 'Soru kimin hakkındaysa o kendi gerçek cevabını gizlice seçer; diğeri onun ne seçtiğini tahmin eder.', 'Cevaplar aynı anda açılır. Doğru tahmin puan getirir; oyun sonunda kim kimi daha iyi tanıyor görürsünüz.'],
  wyr: ['Ekranda iki seçenek çıkar: "Hangisini seçerdin?"', 'İkiniz de kendi tercihinizi gizlice seçin; cevaplar aynı anda açılır.', 'Aynı şeyi seçerseniz ikiniz de puan alırsınız. Uyum oranınız ekranın üstünde görünür.']
};

/** Kalp logosu */
export const LOGO = `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 27s-11-6.6-11-14a6 6 0 0 1 11-3.3A6 6 0 0 1 27 13c0 7.4-11 14-11 14z"/></svg>`;
