# Aşgım

İki kişinin kendi telefonlarından **aynı anda** ya da **tek telefonda sırayla** oynayabileceği oyunlar. Kazanınca "Helal aşgım!" Web'de, Android'de ve iPhone'da çalışır.

**Yapımcı:** Semih Can Durnaz

## Oyunlar ve puanlar

- **XOX, Dört Bağlantı:** galibiyet 3 puan, hızlı galibiyet +1, beraberlik ikinize 1
- **Taş Kağıt Makas:** her el 1, maçı (ilk 3) alan 3, 3-0 ise +1
- **Çiz & Tahmin:** kolay/orta/zor kelime (×1/×1.5/×2); hıza göre 5-4-3-2 puan, çizen yarısını alır; 40 ve 20 saniye kala harf ipucu; "çok yakın" uyarısı
- **Kelime Zinciri:** her kelime 1 (7+ harf 2), rakibin süresi dolarsa 3; itiraz edilen kelimenin puanı geri alınır
- **Beni Ne Kadar Tanıyorsun?:** 7 kategoride 179 soru, 5-30 soru seçilir; doğru 2, 3 üst üste +1, 5 üst üste +2, %80 tanıma +5
- **Hangisini Seçerdin?:** 4 kategoride 123 ikilem; aynı seçim ikinize 1, uyum serisi +1
- Üst üste 3 galibiyet +2. Puanlar cihazda birikir: 10 seviye ve 10 rozet.

## Nasıl oynanır

1. Biriniz adını yazıp **Oda oluştur**'a basar; 5 harfli bir kod ve davet linki çıkar.
2. **WhatsApp ile gönder** düğmesiyle link partnerine gider.
3. Partner linke dokunur, adını yazar ve **Odaya katıl**'a basar.
4. Lobiden bir oyun seçin; ikinizin ekranında da açılır.

Oda sahibinin sayfası açık kalmalıdır. Hesap ya da kurulum gerekmez.

**Tek telefonda:** Ana sayfada "Tek telefonda oyna"ya ikinci oyuncunun adını yazıp başlayın. Gizli seçimlerde (Taş Kağıt Makas, sorular) ekran perdelenir ve telefon el değiştirir. İnternet gerekmez.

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
