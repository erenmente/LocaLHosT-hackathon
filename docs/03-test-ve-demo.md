# YANKI AI — Test planı ve demo senaryosu

## 1. İlk teknik deney: ses yayını gerçekten çalışıyor mu?

Sorumlu: Kişi A. Zaman: KT1 (22.30) sonrası ilk iş, ölçümler 05.00–09.00.

**Kurulum:** Laptop hoparlörü %80 ses, paket `Y1|7|1|K|8,3,5,42|6E` (20 bayt), ggwave'in hızlı sesli protokolü. En az 2 farklı telefon (biri eski/ucuz olsun).

| Koşul | Mesafe | Gürültü | Deneme |
|---|---|---|---|
| Sessiz oda | 1 m / 3 m / 5 m | Sessiz | Her biri 20 |
| Kalabalık ortam | 1 m / 3 m | Arkada konuşma (telefondan kalabalık sesi açılabilir) | Her biri 20 |
| Bozuk paket | 1 m | Sessiz | 20 bilerek bozulmuş paket |

**Kaydedilecekler** (`docs/olcumler.md` içine tablo):
- İlk denemede doğru alım oranı
- Yayın başlangıcından etkinliğin ekranda açılmasına kadar süre (sn)
- Doğru alım için gereken ortalama tekrar sayısı
- Bozuk paketlerden kaçının yanlışlıkla etkinlik açtığı

**Başarı ölçütleri (demo için yeterli sayılır):**
- 3 m sessiz ortamda ilk denemede doğru alım **≥ %90**
- 1 m kalabalık ortamda, 3 tekrar içinde doğru alım **≥ %95**
- Yayın başlangıcından etkinliğin açılmasına kadar **≤ 5 sn**
- Bozuk paketle yanlış etkinlik açılması **0**
- İki telefon aynı yayını aynı anda alıyor

Sunumda yalnızca ölçtüğümüz sayıları söyleriz. Ölçmediğimiz her şey "hedef" diye geçer.

## 2. Diğer kontroller

- [ ] Uçak modu + Wi-Fi ve Bluetooth kapalıyken `/dinle` açılıyor ve paket alıyor
- [ ] Aynı paket 3 kez gelince etkinlik bir kez açılıyor
- [ ] Başka oturumdan gelen paket yok sayılıyor
- [ ] Bilinmeyen şablon (`X`) "cihazda yüklü değil" diyor
- [ ] Ollama kapalıyken öğretmen sayfası kural tabanlı yedekle yine önizleme gösteriyor
- [ ] QR ile başlatma aynı etkinliği açıyor (süre karşılaştırması tabloya)

## 3. Demo öncesi kontrol listesi (sunumdan 30 dk önce)

- [ ] İnternet varken iki telefonda `https://<vercel-adresi>/dinle` aç, bir kez paket al (önbellek dolsun)
- [ ] Telefonları uçak moduna al, Wi-Fi ve Bluetooth kapalı olduğunu ekranda göster
- [ ] Laptopta `.env.local` Supabase satırları boş, `npm start` çalışıyor
- [ ] Ollama açık, model ısıtılmış (bir istek gönderilmiş)
- [ ] Laptop Wi-Fi kapalı
- [ ] Ses %80, telefon parlaklığı tam, ekran kilidi kapalı
- [ ] Basılı QR cevap kartları masada
- [ ] Yedek demo videosu laptopta açık bir sekmede

## 4. Demo senaryosu (hedef 3 dakika)

| # | Ne yapılıyor | Ne söyleniyor | Süre |
|---|---|---|---|
| 1 | Uçak modundaki telefonları ve kapalı Wi-Fi'ı gösteriyoruz | "6 Şubat'ta olduğu gibi: baz istasyonu yok, internet yok. Elimizde bir öğretmen laptopu ve birkaç telefon var." | 20 sn |
| 2 | Jüriden iki sayı istiyoruz: "Pizza kaç dilim, kaçı yendi?" (ör. 8 ve 3) | | 15 sn |
| 3 | Öğretmen sayfasına yazıyoruz: "5. sınıf, 8 dilimli pizzanın 3'ü yendi, 5 soru" → yerel model önerisi ve önizleme | "Bu yapay zekâ bu laptopta çalışıyor, internete çıkmıyor." | 30 sn |
| 4 | Yayınla → kısa ses → iki telefonda aynı pizza açılıyor | "Gönderdiğimiz şey içerik değil, 20 baytlık bir tarif. Telefon dersi kendisi kuruyor." | 20 sn |
| 5 | Bir telefonda görsel, diğerinde sesli mod (soru sesli okunuyor, dilime dokununca ton + titreşim) | "Görme engelli öğrenci aynı derse aynı anda katılıyor." | 30 sn |
| 6 | Jüri basılı QR kartlarla cevap veriyor, laptop kamerası tarıyor, dağılım grafiği | "Telefonu olmayan öğrenci de cevap verebiliyor." | 30 sn |
| 7 | Yapay zekâ analizi: "Öğrencilerin bir kısmı 3/5 dedi: yenen dilimi kalanla karşılaştırıyor." → takip etkinliği → tekrar yayın | | 25 sn |
| 8 | Ölçüm tablosu: alım oranı, süre, alıcı sayısı | Sadece ölçülen sayılar | 10 sn |

**Yedekler:** Ses alınmazsa → aynı paketi ekrandaki QR ile başlat. Model yanıt vermezse → kural tabanlı yedek zaten önizlemeyi doldurur. Her şey çökerse → yedek video.
