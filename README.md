# Aşgım

Semih ve Gökçe için: iki kişinin kendi telefonlarından **aynı anda** oynayabileceği oyunlar. Kazanınca "Helal aşgım!"

**Yapımcı:** Semih Can Durnaz

## Oyunlar

- **Klasik:** XOX, Dört Bağlantı, Taş Kağıt Makas
- **Çizim ve kelime:** Çiz & Tahmin (80 saniye, sırayla çizilir), Kelime Zinciri (son harfle başla, 20 saniye, itiraz hakkı)
- **Çift soruları:** Beni Ne Kadar Tanıyorsun? (10 soru, tanıma yüzdesi), Hangisini Seçerdin? (uyum yüzdesi)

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
