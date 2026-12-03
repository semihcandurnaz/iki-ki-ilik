# Aşgım

İki kişinin kendi telefonlarından **aynı anda** oynayabileceği oyunlar. Kazanınca "Helal aşgım!" Web'de, Android'de ve iPhone'da çalışır.

**Yapımcı:** Semih Can Durnaz

## Oyunlar

- **Klasik:** XOX, Dört Bağlantı, Taş Kağıt Makas
- **Çizim ve kelime:** Çiz & Tahmin (80 saniye, sırayla çizilir; ne kadar hızlı bilinirse o kadar puan: 5/4/3/2, çizen yarısını alır; 40 ve 20 saniye kala harf ipucu; bir harf yanlışsa "çok yakın" uyarısı; Türkçe karaktersiz yazılan tahmin de kabul), Kelime Zinciri (son harfle başla, 20 saniye, itiraz hakkı)
- **Çift soruları:** Beni Ne Kadar Tanıyorsun? (100 soruluk havuz, 5/10/15/20/30 soru seçilir, üst üste 3 doğrudan sonra her doğru 2 puan, sonuçta tanıma yüzdesi ve yorum), Hangisini Seçerdin? (72 ikilem, uyum yüzdesi)

## Nasıl oynanır

1. Biriniz adını yazıp **Oda oluştur**'a basar; 5 harfli bir kod ve davet linki çıkar.
2. **WhatsApp ile gönder** düğmesiyle link partnerine gider.
3. Partner linke dokunur, adını yazar ve **Odaya katıl**'a basar.
4. Lobiden bir oyun seçin; ikinizin ekranında da açılır.

Oda sahibinin sayfası açık kalmalıdır. Hesap ya da kurulum gerekmez.

## Teknik

Düz HTML, CSS ve JavaScript (ES modülleri); derleme adımı yoktur. İki cihaz [PeerJS](https://peerjs.com/) ile doğrudan (WebRTC) bağlanır; eşleştirme için PeerJS'in ücretsiz genel sunucusu kullanılır. Oyun durumu oda sahibinin cihazında tutulur ve diğer cihaza eşitlenir.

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
