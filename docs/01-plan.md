# YANKI AI — Hackathon planı

> Ekip için tek sayfalık özet. Saatler Türkiye saati. Son güncelleme: 19 Ara 19.05. Uygulama 20 Ara 10.00’da biter, sunum dosyası 12.00’ye kadar yüklenir, sunum 16.00.
> Teknik ayrıntı: [02-mimari.md](02-mimari.md) · Test ve demo: [03-test-ve-demo.md](03-test-ve-demo.md) · Jüri soruları: [04-degerlendirme.md](04-degerlendirme.md) · İlk öneri: [00-oneri.md](00-oneri.md)

## 1. Tek cümlede

Deprem gibi afetlerden sonra internet, baz istasyonu ve elektrik kesildiğinde, **öğretmen laptopundaki yerel yapay zekâ** ile ilkokul ve ortaokul etkinliği hazırlar, bunu **birkaç saniyelik bir ses sinyaliyle** sınıftaki tüm telefonlara aynı anda gönderir. Öğrenciler internetsiz kendi seviyelerinde çalışır, cevaplar kamerayla toplanır, yapay zekâ bir sonraki adımı önerir.

**Alt tema:** 1. Engelsiz Erişim (kriz anında eğitim, dezavantajlı bölgeler).
**Hedef kitle:** Çadır kent, konteyner kent veya geçici sınıflarda okuyan 1–8. sınıf öğrencileri ve öğretmenleri.

## 2. Neden ses?

- Eşleştirme yok: Bluetooth gibi cihaz cihaz bağlanmak gerekmez, tek yayını odadaki herkes aynı anda duyar.
- Altyapı yok: Wi-Fi modemi, SIM kart, baz istasyonu gerekmez. Her telefonda mikrofon var.
- Yayına gömülebilir: Aynı ses paketi ileride radyo veya televizyon yayınına eklenebilir (afette en son kesilen kanallar).
- Dürüst sınır: Ses yavaştır (saniyede 8–16 bayt). Bu yüzden **içerik değil, komut** gönderiyoruz. İçerik (şablonlar, çizim kodu) telefonda önceden yüklü.

## 3. Stack kararı ve gerekçesi

Öneri belgesindeki FastAPI + Flutter + SQLite yerine **repodaki Next.js iskeletiyle** devam ediyoruz.

| Öneri belgesinde | Hackathonda | Neden |
|---|---|---|
| Flutter / Android uygulama | Next.js **PWA** (`/dinle` sayfası) | Kurulum yok, tek kod tabanı, ekip zaten bunu biliyor |
| Python FastAPI yerel servis | Next.js API route (laptopta `npm start`) | İkinci dil ve sunucu yok |
| Ollama / llama.cpp | **Ollama**, laptopta | Ücretsiz, gerçekten internetsiz. API kredimiz yok |
| ggwave | **ggwave** npm paketi (WASM) | Hazır, tarayıcıda çalışıyor |
| OpenCV + ArUco kartlar | **QR kod** kartlar + `jsqr` | Tarayıcıda tek paketle çalışır |
| SymPy | TypeScript'te basit kontrol | Kesir/aritmetik doğrulaması birkaç satır |
| SQLite / Supabase | `localStorage` | Çevrimdışı demo için yeterli. Supabase MVP'de kullanılmıyor |
| OFDM, Reed–Solomon | Yok (ggwave'in kendi hata düzeltmesi var) | Zaman yok, gelecek sürüm |

## 4. Kapsam (önceliğe göre)

**P0: Bunlar olmadan demo yok** (hedef: 00.30)
1. Öğretmen sayfası: doğal dil isteği → yerel model → şablon + parametre önizlemesi → "Yayınla" düğmesi.
2. Ses yayını ve alımı: laptop hoparlöründen paket, telefonda mikrofonla çözme, sağlama kontrolü.
3. Kesir (pizza) etkinliği: `K` şablonu, SVG pizza + aynı tohumdan aynı 5 soru.
4. Uçak modunda çalışma: `/dinle` sayfası telefonda önbellekten açılıyor.
5. Kural tabanlı yedek: model yanıt vermezse istekten şablonu basit kurallarla seçmek.

**P1: Demoyu güçlü yapanlar** (hedef: 04.30)
6. Cevap toplama: öğrenci ekranında cevap QR'ı ve basılı QR kartlar, öğretmen kamerasıyla tarama, dağılım grafiği.
7. Yapay zekâ analizi: cevap dağılımından kavram yanılgısı + takip etkinliği önerisi, tek tıkla yeniden yayın.
8. Sesli mod (görme engelli öğrenci): soruyu sesli okuma (`speak`), dilimlere dokununca ton ve titreşim.
9. Seviye uyarlama: yanlış cevapta aynı tohumdan daha kolay soru, ipucu.
10. QR ile başlatma yedeği: aynı paket öğretmen ekranında QR olarak da görünür.

**P2: Zaman kalırsa**
11. Aritmetik alıştırma şablonu `A` (ilkokul dört işlem).
12. Sayı doğrusu şablonu `S`.
13. Ses yayını ölçüm ekranı (süre, deneme sayısı) jüriye canlı gösterim için.

**Kapsam dışı (sunumda "gelecek" diye anlatılır):** radyo/TV yayını, cihazdan cihaza aktarma (mesh), akustik geri dönüş, 100 kelimelik serbest metin aktarımı, çok dilli paketler, güneş enerjili istasyon.

## 5. İş dağılımı

Her kişi kendi klasörlerinde çalışır. Ortak sözleşme `src/lib/yanki/protocol.ts` hazır. Değiştirmeden önce gruba yazın.

| Kişi | Sorumluluk | Dosyalar |
|---|---|---|
| **Kişi A — Ses ve kamera** ([İsim]) | ggwave entegrasyonu (gönder/dinle), `<Listener>` bileşeni, service worker çevrimdışı önbelleği, sonra kamera ile QR tarama | `src/lib/yanki/audio.ts`, `src/lib/yanki/qr.ts`, `src/components/yanki/listener.tsx`, `src/components/yanki/qr-scanner.tsx`, `public/sw.js` |
| **Kişi B — Öğrenci deneyimi** ([İsim]) | `/dinle` sayfası, etkinlik motoru, pizza SVG, soru üretimi, cevap QR'ı, sesli mod, seviye uyarlama | `src/app/dinle/`, `src/lib/yanki/activities/`, `src/components/yanki/activity/` |
| **Eren — Öğretmen paneli, yapay zekâ, sunum** | Ollama kurulumu, `ai.ts`'e Ollama desteği, `/api/yanki/plan` ve `/api/yanki/analiz`, öğretmen sayfası, Vercel, sunum ve demo provası | `src/app/ogretmen/`, `src/app/api/yanki/`, `src/lib/ai.ts`, `src/lib/site.ts`, `docs/` |

Engellenmemek için: A işini bitirene kadar B, `?paket=Y1|...` adres parametresiyle etkinliği açar. Eren, A bitene kadar "Yayınla" düğmesinde paketi ekrana yazar.

## 6. Zaman çizelgesi

| Saat | İş | Kilometre taşı |
|---|---|---|
| 19.00–19.45 | Herkes repoyu çeker, bu belgeleri okur. Eren Ollama + model indirir (internet varken!). A, telefonda https://waver.ggerganov.com ile laptop sesini almayı dener. | Ses fikri bu ortamda çalışıyor mu, 10 dakikada görürüz |
| 19.45–22.30 | Faz 1: herkes kendi P0 parçası | |
| **22.30** | **KT1:** Laptoptan yayın, telefonda paket ekrana düşüyor | Olmazsa: QR başlatma birincil olur, ses "deney" olarak sunulur |
| 22.30–00.30 | Entegrasyon, Vercel'e deploy, uçak modu testi | |
| **00.30** | **KT2:** Uçak modunda iki telefon aynı pizzayı açıyor | P0 bitti |
| 00.30–04.30 | Faz 2: P1 özellikleri | |
| 01.00–07.00 | Dönüşümlü uyku: herkes en az 2 saat, aynı anda en fazla bir kişi | |
| 04.30–07.00 | Ölçümler (03 belgesindeki tablo), P2 ancak her şey bittiyse | |
| **07.00** | **KT3: Özellik dondurma.** Bundan sonra yeni özellik yok, sadece hata düzeltme | |
| 07.00–09.00 | Hata düzeltme, demo provası 1, yedek demo videosu çekimi | |
| 09.00–10.00 | Son build, son deploy, telefonlarda önbelleği yenile | **10.00 uygulama bitti** |
| 10.00–12.00 | Slaytlar (ölçüm sonuçları dahil), sunum dosyasını yükle | **12.00 sunum yüklendi** |
| 12.00–15.30 | Demo provası ×3, jüri soruları (04 belgesi), dinlenme | |
| 15.30–16.00 | Demo öncesi kontrol listesi (03 belgesi) | |
| **16.00** | **Sunum** | |

## 7. Riskler ve yedekler

| Risk | Olasılık | Yedek |
|---|---|---|
| Sunum salonu gürültülü, ses alınmıyor | Orta | Telefonları hoparlöre 1 m yakın tut, yayını 3 kez tekrarla, son çare QR başlatma |
| Mikrofon izni / HTTPS sorunu | Yüksek (önlenebilir) | `/dinle` mutlaka Vercel (https) üzerinden açılsın. Demo için Android Chrome kullan |
| Önbellek boş, uçak modunda sayfa açılmıyor | Orta | Demo öncesi kontrol listesi (03 belgesi): `/dinle` internetliyken bir kez açılır |
| Yerel model yavaş veya Türkçesi zayıf | Orta | Küçük model, demo öncesi ısıtma, kural tabanlı yedek, model çıktısı her zaman doğrulanır |
| Laptopta Supabase açık, internetsiz giriş bozuluyor | Yüksek | Demo laptopunda `.env.local` içinde Supabase satırları boş (demo modu) |
| ggwave Next.js içinde yüklenmiyor | Düşük | Yalnızca tarayıcıda `import()` ile yükle. Olmazsa paketin `ggwave.js` dosyasını `public/`a koy |

## 8. Teslimde neler olacak

- Çalışan PWA (Vercel adresi) + laptopta öğretmen paneli
- Bu `docs/` klasörü
- 2 dakikalık yedek demo videosu
- Ölçüm tablosu (gerçek sayılar, tahmin değil)
- 5–7 slaytlık sunum
