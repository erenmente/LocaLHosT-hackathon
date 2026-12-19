# YANKI AI — Hackathon planı

> Ekip için özet. Saatler Türkiye saati. Son güncelleme: 19 Ara 20.15.
> **Uygulama 20 Ara 10.00'da biter, sunum dosyası 12.00'ye kadar yüklenir, sunum 16.00.**
> Teknik ayrıntı: [02-mimari.md](02-mimari.md) · Test ve demo: [03-test-ve-demo.md](03-test-ve-demo.md) · Jüri soruları: [04-degerlendirme.md](04-degerlendirme.md)
> Öneriler: [00-oneri-seed.md](00-oneri-seed.md) (ana hikâye) · [00-oneri-wave.md](00-oneri-wave.md) (sınıf modu, ilk öneri)

## 1. Tek cümlede

Deprem gibi afetlerden sonra okula gidemeyen ve interneti olmayan bir 4. sınıf öğrencisinin telefonuna, öğretmen **birkaç saniyelik bir ses sinyaliyle** o günün ders planını gönderir. Telefon (APK) planı **internetsiz** olarak kendi içindeki kütüphaneden matematik, Türkçe ve fen sorularına dönüştürür, cevapları kontrol eder, çocuk hata yapınca **hatanın nedenine göre ipucu** verir. Planı öğretmenin laptopundaki **yerel yapay zekâ** (Ollama) hazırlar.

**Alt tema:** 1. Engelsiz Erişim (kriz anında eğitim, dezavantajlı bölgeler).
**Hedef kitle (hackathon):** 4. sınıf. Diğer sınıflar APK çıktıktan sonra.
**Dersler:** Matematik, Türkçe, Fen Bilimleri. Müfredat MEB 4. sınıf kazanımlarından.

## 2. Alınan kararlar (19 Ara)

| Karar | Seçim | Neden |
|---|---|---|
| Ana hikâye | **YANKI SEED** (evdeki çocuk, günlük plan sesle gelir). Sınıf modu (kamera ile cevap toplama) zaman kalırsa | Afet hikâyesine en iyi oturan, 14 saatte bitme ihtimali en yüksek |
| Öğrenci uygulaması | **Android APK, Capacitor + TypeScript/React** (Play Store yok) | ggwave'in hazır JS sürümü var, öğretmen tarafıyla aynı dil ve ortak kod |
| Öğretmen tarafı | Laptopta çalışan Next.js paneli (bu repo) | İskelet hazır |
| Yapay zekâ | **Laptopta Ollama** (yerel, ücretsiz, internetsiz) | API kredimiz yok, "internetsiz" iddiasıyla uyumlu |
| Ses ile veri | ggwave | Hazır, tarayıcı/WebView içinde çalışıyor |
| Veritabanı | Yok. Telefonda `localStorage` | Supabase internet ister, MVP'de kullanılmıyor |
| Ekran tasarımı | Öğrenci uygulamasını yapan kişinin yaratıcılığına bırakıldı | |
| Demo cihazları | Öğretmen bilgisayarı **Mali'nin laptopu** (Ollama kurulu). Öğrenci: Mali'nin Android telefonu + ikinci bir Android telefon | |

## 3. Kapsam (önceliğe göre)

**P0: Bunlar olmadan demo yok** (hedef: 00.30)
1. **Öğretmen paneli:** Plan formu (sınıf, ders başına soru sayısı, zorluk, odak konu) + "Yapay zekâya sor" kutusu: öğretmen düz cümle yazar, Ollama formu doldurur. Yazılım doğrular, öğretmen önizler, "Yayınla" ile hoparlörden ses paketi çıkar.
2. **Ses hattı:** ggwave ile gönder (laptop) ve dinle (APK). Kanal, CRC ve sürüm kontrolü (`shared/yanki/protocol.ts` hazır).
3. **APK:** Dinle ekranı → günlük plan açılır → **matematik** soruları tohumdan üretilir → cevap kontrolü.
4. **Elde hatası teşhisi:** 35 + 27 = 52 gibi cevapta "eldeyi unutmuş olabilir" → ipucu → ara soru → asıl soruya dönüş.
5. **Uçak modunda çalışma:** APK hiçbir şey indirmeden açılıyor ve paket alıyor.

**P1: Demoyu güçlü yapanlar** (hedef: 05.00)
6. **Türkçe ve Fen:** Kütüphaneden günlük 5'er soru, yanlış seçeneğe bağlı ipuçları (Mali'nin içeriği).
7. **Kişisel tekrar:** İlerleme telefonda tutulur. Zayıf konu (ör. çarpma %40) bir sonraki planda tekrar sorulur. İki telefonda farklı geçmiş → aynı yayından farklı tekrar.
8. **Kayıtla yayın:** Öğretmen paneli yayını `.wav` olarak indirir. Başka telefondan çalınan kayıt da planı açar (WhatsApp sesli mesajı da denenir).
9. **Çevrimdışı takvim:** Yayın gelmezse telefon son plana göre ertesi günü kendisi açar.
10. **Sesli yönerge:** Soru ve ipucu sesli okunur (Capacitor TTS eklentisi, WebView'de tarayıcı sesi çalışmayabilir).
11. **Yapay zekâ ile ipucu hazırlama:** Öğretmen panelinde hata türü için ipucu önerisi, öğretmen onaylar, kütüphaneye eklenir.

**P2: Zaman kalırsa**
12. İlerleme özetini öğretmene aktarma: öğrenci ekranında QR, laptop kamerası okur, Ollama sınıf için öneri yazar.
13. Telafi paketi (`T` türü): tek bir kazanım için ek alıştırma.
14. Sınıf modu: kamera ile basılı kartlardan cevap toplama.

**Kapsam dışı (sunumda "gelecek"):** diğer sınıflar, Sosyal Bilgiler ve İngilizce, gerçek radyo yayını testi, 1–2. sınıf okuma-yazma etkinlikleri, cihazlar arası aktarım, Play Store.

## 4. İş dağılımı

Her kişi kendi klasöründe çalışır. Ortak dosya `shared/yanki/protocol.ts` hazır, değiştirmeden önce gruba yazın.

| Kişi | Sorumluluk | Klasörler |
|---|---|---|
| **Mali — İçerik ve öğrenme motoru** | MEB 4. sınıf kazanımları (Mat, Türkçe, Fen). Matematik soru üreteçleri (toplama, çıkarma, çarpma, tohumla). Hata teşhisi kuralları (elde, onluk bozma, basamak) ve ipuçları. Türkçe/Fen soru bankası (JSON). Paketten günlük soru listesini üreten fonksiyon. Kişisel tekrar kuralları. **Arayüz yok, saf TypeScript.** | `shared/yanki/seed/`, `shared/yanki/content/` |
| **[3. kişi] — Öğrenci uygulaması (APK)** | `ogrenci-app/` (Vite + React + Capacitor). Ekran tasarımı. ggwave ile dinleme (`shared/yanki/wave.ts`, gönderme kısmını Eren de kullanacak). Mikrofon izni. İlerlemeyi kaydetme. Çevrimdışı takvim. Sesli yönerge. APK derleme. | `ogrenci-app/`, `shared/yanki/wave.ts` |
| **Eren — Öğretmen paneli, yapay zekâ, sunum** | Ollama'yı demo laptopuna kurma. `src/lib/ai.ts`'e Ollama desteği. `/api/yanki/plan` (P1'de `/api/yanki/ipucu`). Öğretmen sayfası: form + yapay zekâ kutusu + önizleme + yayınla + `.wav` indir. Ölçümler. Sunum ve demo provası. | `src/app/ogretmen/`, `src/app/api/yanki/`, `src/lib/ai.ts`, `docs/` |

**Birbirini beklememek için:**
- Mali'nin fonksiyonları hazır olana kadar APK, sabit örnek sorularla ekranları kurar.
- `wave.ts` hazır olana kadar Eren "Yayınla" düğmesinde paketi ekrana yazar, APK'da da paketi elle yapıştırma kutusu olur.
- Herkes paketi aynı `encodePacket` / `decodePacket` ile üretir ve okur.

## 5. Zaman çizelgesi

| Saat | İş | Kilometre taşı |
|---|---|---|
| 20.15–21.00 | APK iskeleti kurulur ve telefona yüklenir. Mali içerik ve kazanım listesine devam eder. Eren demo laptopuna Ollama kurar, panel iskeletini açar | |
| **21.00** | **KT0 (en kritik):** APK telefonda açılıyor, mikrofon izni alıyor ve waver'dan gelen mesajı çözüyor | Olmazsa: öğrenci tarafı telefonda Chrome ile açılan web sayfası olarak demo edilir (aynı kod) |
| 21.00–00.30 | Faz 1: herkes kendi P0 parçası | |
| **00.30** | **KT1:** Laptoptan yayın → uçak modundaki APK günlük planı açıyor, matematik soruları ve elde ipucu çalışıyor | P0 bitti |
| 00.30–05.00 | Faz 2: P1 özellikleri | |
| 01.00–07.00 | Dönüşümlü uyku: herkes en az 2 saat, aynı anda en fazla bir kişi | |
| 05.00–07.00 | Ölçümler (03 belgesi), P2 ancak her şey bittiyse | |
| **07.00** | **KT2: Özellik dondurma.** Sadece hata düzeltme | |
| 07.00–09.00 | Hata düzeltme, demo provası 1, yedek demo videosu | |
| 09.00–10.00 | Son APK, demo telefonlarına kurulum, son kontrol | **10.00 uygulama bitti** |
| 10.00–12.00 | Slaytlar (ölçüm sonuçları dahil), sunum dosyasını yükle | **12.00 sunum yüklendi** |
| 12.00–15.30 | Demo provası ×3, jüri soruları (04 belgesi), dinlenme | |
| 15.30–16.00 | Demo öncesi kontrol listesi (03 belgesi) | |
| **16.00** | **Sunum** | |

## 6. Riskler ve yedekler

| Risk | Olasılık | Yedek |
|---|---|---|
| APK içinde mikrofon çalışmıyor | Orta | 21.00'de test ediyoruz. Olmazsa öğrenci tarafı Chrome'da web sayfası olarak gösterilir |
| Eski telefonda ggwave çalışmıyor | Orta | Demo telefonlarını önceden seç: Android 8+, güncel Android System WebView |
| Sunum salonu gürültülü | Orta | Telefonu hoparlöre 1 m yakın tut, yayını 3 kez tekrarla, son çare paketi elle yapıştırma kutusu |
| Yerel model yavaş veya Türkçesi zayıf | Orta | Form elle de doldurulabiliyor, model sadece kolaylık. Demo öncesi modeli ısıt |
| İçerik yanlışı (yanlış cevap, müfredat dışı soru) | Orta | Mali her soruyu MEB kazanımıyla eşleştirip kontrol eder. Matematikte cevap kodla hesaplanır |
| APK derlemesi uzun sürüyor | Orta | Derleme GitHub'da otomatik. Son APK en geç 09.00'da alınır |

## 7. Teslimde neler olacak

- Öğrenci APK'sı + laptopta öğretmen paneli
- Bu `docs/` klasörü
- 2 dakikalık yedek demo videosu
- Ölçüm tablosu (gerçek sayılar, tahmin değil)
- Sunum dosyası (12.00'ye kadar yüklenecek)
