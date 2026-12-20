# YANKI AI — Test planı ve demo senaryosu

## 1. İlk teknik deney: ses yayını gerçekten çalışıyor mu?

**Ön test (Mali, 19 Ara 20.00):** waver.ggerganov.com ile laptop → telefon, 1 m ve 3 m. Kayıtla yayın: waver sesini telefona kaydet, başka telefondan çal, WhatsApp sesli mesajıyla da dene.

**Asıl ölçüm** (Eren + Enes, 05.00–07.00): Kendi APK'mız ve kendi paketimizle.

**Kurulum:** Laptop hoparlörü %80 ses, paket `4$({nM5TQq]y` (12 bayt, kısa Y2; karşılaştırma için eski 34 baytlık `Y1|7|1|G|1,4,12,2,10,5,5,3,8492|47`), ggwave hızlı sesli protokol. En az 2 farklı Android telefon (biri eski/ucuz olsun).

| Koşul | Mesafe | Gürültü | Deneme |
|---|---|---|---|
| Sessiz oda | 1 m / 3 m | Sessiz | Her biri 20 |
| Gürültülü | 1 m | Arkada konuşma (başka telefondan kalabalık sesi) | 20 |
| Kayıttan çalma | 1 m | Sessiz | `.wav` 10, WhatsApp sesli mesaj 10 |
| Bozuk paket | 1 m | Sessiz | 20 bilerek bozulmuş paket |

**Kaydedilecekler** (`docs/olcumler.md` içine tablo):
- İlk denemede doğru alım oranı
- Yayın başlangıcından planın ekranda açılmasına kadar süre (sn)
- Doğru alım için gereken ortalama tekrar sayısı
- Bozuk paketlerden kaçının yanlışlıkla plan açtığı
- Üretilen 100 matematik sorusunda hatalı soru sayısı (cevap, seçenek tekrarı)

**Başarı ölçütleri (demo için yeterli sayılır):**
- 1 m sessiz ortamda ilk denemede doğru alım **≥ %90**
- 1 m gürültülü ortamda, 3 tekrar içinde doğru alım **≥ %95**
- Yayın başlangıcından planın açılmasına kadar **≤ 6 sn**
- Bozuk paketle yanlış plan açılması **0**
- Aynı paket + aynı ilerleme iki telefonda **aynı soruları** üretiyor
- 100 üretilen soruda hatalı soru **0**

Sunumda yalnızca ölçtüğümüz sayıları söyleriz. Ölçmediğimiz her şey "hedef" diye geçer.

## 2. Diğer kontroller

- [ ] Uçak modu + Wi-Fi ve Bluetooth kapalıyken APK açılıyor ve paket alıyor
- [ ] Aynı paket 3 kez gelince plan bir kez açılıyor
- [ ] Başka kanaldan gelen paket yok sayılıyor
- [ ] Farklı kütüphane sürümü "uygulamayı güncelle" diyor
- [ ] Yarım kalan plan uygulama kapanıp açılınca kaldığı yerden devam ediyor
- [ ] Yayın gelmeyince çevrimdışı takvim ertesi günü açıyor (P1)
- [ ] Ollama kapalıyken öğretmen paneli formu elle doldurmaya izin veriyor

## 3. Demo öncesi kontrol listesi (sunumdan 30 dk önce)

- [ ] İki telefonda son APK kurulu, kanal 7 girilmiş
- [ ] Telefon A: "çarpmada zayıf" geçmişi yüklü. Telefon B: temiz profil (kurgusal isimler)
- [ ] Telefonlar uçak modunda, Wi-Fi ve Bluetooth kapalı olduğu ekranda görünüyor
- [ ] Laptopta `.env.local` Supabase satırları boş, `npm start` çalışıyor, Wi-Fi kapalı
- [ ] Ollama açık, model ısıtılmış (bir istek gönderilmiş)
- [ ] Yayının `.wav` kaydı üçüncü bir telefonda hazır
- [ ] Ses %80, telefon parlaklığı tam, ekran kilidi kapalı
- [ ] Yedek demo videosu laptopta açık bir sekmede

## 4. Demo senaryosu (hedef 3 dakika)

| # | Ne yapılıyor | Ne söyleniyor | Süre |
|---|---|---|---|
| 1 | Uçak modundaki telefonları ve kapalı Wi-Fi'ı gösteriyoruz | "6 Şubat'tan sonra bölgede çok sayıda çocuk uzun süre okula gidemedi, iletişim kesildi." (Mali'nin bulduğu kaynaklı rakamı burada söyle.) "Ama çoğu ailede bir telefon vardı." | 20 sn |
| 2 | Öğretmen panelinde düz cümle: "Yarın 4. sınıf, çarpmada zorlanıyorlar, 20 soruluk plan" → yerel model formu dolduruyor | "Bu yapay zekâ bu laptopta çalışıyor, internete çıkmıyor." | 30 sn |
| 3 | Yayınla → kısa ses → iki telefonda günlük plan açılıyor (matematik, Türkçe, fen) | "Gönderdiğimiz şey ders değil, 12 baytlık bir tarif. Telefon dersi kendisi kuruyor." | 25 sn |
| 4 | Telefon A'da ek çarpma tekrarı var, B'de yok | "Aynı yayın, her çocuğa kendi ihtiyacına göre ders." | 15 sn |
| 5 | Telefon A'da (demo profili Ayşe) 35 + 27 sorusuna 52 yazılıyor → ipucu → ara soru → doğru cevap. Not: sorular seviyeye göre seçilir; yeni ya da boş profilde ilk soru 37 + 7 olur, bu yüzden adım A profilinde yapılır | "Yanlışın nedenini bulup ona göre yardım ediyor." | 35 sn |
| 6 | Üçüncü telefondan yayının kaydı çalınıyor → bir telefon yine planı açıyor | "Öğretmen yayını kaydedip radyoya, anons hoparlörüne ya da WhatsApp'a verebilir." | 20 sn |
| 7 | Ölçüm tablosu: alım oranı, süre, paket boyutu | Sadece ölçülen sayılar | 15 sn |

**Yedekler:** Ses alınmazsa → paketi elle yapıştırma kutusu. Model yanıt vermezse → formu elle doldur. Her şey çökerse → yedek video.
