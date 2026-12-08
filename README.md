# Aşgım

İki kişinin kendi telefonlarından **aynı anda** ya da **tek telefonda sırayla** oynayabileceği oyunlar. Kazanınca "Helal aşgım!" Web'de, Android'de ve iPhone'da çalışır.

**Yapımcı:** Semih Can Durnaz

## Oyunlar ve puanlar

- **XOX, Dört Bağlantı, Taş Kağıt Makas:** kazanan 1 puan alır (Taş Kağıt Makas'ta ilk 3 eli alan kazanır)
- **Çiz & Tahmin:** kolay 1, orta 2, zor 3 puan; bilen ve çizen aynı puanı alır, 20 saniye içinde bilinirse ikinize +1; harf ipucu ve "çok yakın" uyarısı
- **Kelime Zinciri:** rakibinin süresi dolarsa kazanırsın, 1 puan
- **Beni Ne Kadar Tanıyorsun?:** doğru tahmin 1, üst üste 3 ve daha fazla doğru her biri +1, %80 ve üzeri tanıma +3
- **Hangisini Seçerdin?:** aynı seçim ikinize 1, uyum serisi +1
- **Halat Çekme:** 10 saniye hızlı dokunma yarışı; mendili kendi çizgine geçiren ya da süre sonunda önde olan 1 puan
- **Hafıza Zinciri:** renk sırasını tekrarla ve bir renk ekle; ilk şaşıran kaybeder, kazanan 1 puan
- **Tam Zamanında:** 1–20 sn arası gizli sayaçla hedef süreyi tuttur; 5 turu alan 1 puan
- **Emoji Bilmece:** kolaydan zora 10 emoji bulmacası; sonunda önde olan 1 puan
- **Tahmin Ustası:** sayısal sorularda gerçeğe en yakın tahmin turu alır; 5 turu alan 1 puan
- Puanlar cihazda birikir: 10 seviye ve 10 rozet.

## Nasıl oynanır

1. Biriniz **Oda oluştur**'a basar; kod ve davet linki çıkar.
2. Link WhatsApp ile partnerine gider; partner linke dokunup odaya katılır.
3. Lobiden bir oyun seçin; ikinizin ekranında da açılır.

**Arkadaşlar:** Birlikte oynadığınız kişi kendiliğinden arkadaş listenize eklenir; arkadaş koduyla da eklenebilir. Sonraki seferlerde link göndermeye gerek yok: listede **Oyna**'ya basınca karşı tarafa davet düşer, **Katıl** deyince oda açılır. Davet için arkadaşın uygulaması açık olmalıdır.

**Bağlantı:** Kopma olursa uygulama kendiliğinden yeniden bağlanır (uygulama arka plana alınıp geri gelince, ağ değişince de). Ekranın altındaki şerit bağlantı durumunu gösterir.

**Tek telefonda:** Ana sayfada ikinci oyuncunun adını yazıp başlayın. Gizli seçimlerde ekran perdelenir ve telefon el değiştirir. İnternet gerekmez.

## Teknik

Düz HTML, CSS ve JavaScript (ES modülleri); derleme adımı yoktur. Uygulama paketinde PeerJS kütüphanesi pakete gömülür (`npm run www`), web'de CDN'den yüklenir. Android geri tuşu oyundan lobiye, lobiden ana sayfaya döner. İki cihaz [PeerJS](https://peerjs.com/) ile doğrudan (WebRTC) bağlanır; eşleştirme için PeerJS'in ücretsiz genel sunucusu kullanılır. Oyun durumu oda sahibinin cihazında tutulur ve diğer cihaza eşitlenir.

Aynı tarayıcıda iki sekmeyle denemek için adrese `?yerel=1` ekleyin (BroadcastChannel kullanılır, internet gerekmez).

```bash
python3 -m http.server 8000   # http://localhost:8000/?yerel=1
```

## Mobil uygulamalar

### Android

Uygulama [Capacitor](https://capacitorjs.com/) ile aynı web dosyalarından üretilir. `android/` klasörü depoda tutulmaz; GitHub Actions (`.github/workflows/android.yml`) her gönderimde onu baştan oluşturur ve iki dosya çıkarır:

- `Asgim-test.apk`: telefona doğrudan kurup denemek için
- `Asgim-playstore.aab`: Play Console'a yüklemek için (imzalı)

Dosyalar Actions sekmesindeki çalışmanın altında **Asgim-android** adıyla indirilir. AAB'nin imzalanması için depo ayarlarında (Settings → Secrets and variables → Actions) iki gizli değer gerekir: `ANDROID_KEYSTORE_BASE64` ve `ANDROID_KEYSTORE_PASSWORD`. Anahtar dosyasını kaybetmeyin; her güncelleme aynı anahtarla imzalanmalıdır.

### iPhone (App Store)

`.github/workflows/ios.yml` her gönderimde iOS projesini bir Mac sunucusunda oluşturur. Apple anahtarları tanımlı değilse yalnızca derlemenin çalıştığını doğrular; tanımlıysa uygulamayı imzalayıp doğrudan App Store Connect'e (TestFlight) yükler. Mac gerekmez.

Gerekenler:

1. Apple Developer Program üyeliği (yıllık ücretli).
2. App Store Connect → Uygulamalar → **+** ile yeni uygulama; paket kimliği `com.semihcandurnaz.asgim`.
3. App Store Connect → Kullanıcılar ve Erişim → Entegrasyonlar → **App Store Connect API**: "App Manager" yetkili bir anahtar oluştur, `.p8` dosyasını indir.
4. Depo ayarlarında dört gizli değer: `APPLE_TEAM_ID`, `APPSTORE_KEY_ID`, `APPSTORE_ISSUER_ID`, `APPSTORE_KEY_P8_BASE64` (`base64 -i AuthKey_XXXX.p8` çıktısı).
5. Bir sonraki gönderimden sonra yapı TestFlight'ta görünür; oradan incelemeye gönderilir.

Uygulama içinden gönderilen davet linkleri web adresine (`semihcandurnaz.github.io/iki-ki-ilik`) gider; partnerin uygulaması yoksa tarayıcıdan oynar.

Mağaza görselleri ve metinleri `magaza/` klasöründedir. Gizlilik politikası: `gizlilik.html`.
