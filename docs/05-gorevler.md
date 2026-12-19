# YANKI AI — Görev tablosu

> Saatler 19–20 Aralık, Türkiye saati. "Bitiş" o görevin en geç bitmesi gereken saat. Öncelik: **P0** demo için şart, **P1** demoyu güçlendirir, **P2** zaman kalırsa.
> **Takip GitHub Issues'ta:** her görev bir issue (#2–#34), başlıkta görev kodu var (ör. `[M4]`). Etiketler: `mali`, `apk`, `eren`, `ortak`, `P0`/`P1`/`P2`. Görevi alan kendini assign etsin, işi kapatan PR'a `Closes #<no>` yazsın. Bu tablo ilk plan, güncel durum için issue'lara bakın.
> Durum: ⬜ başlamadı · 🔄 sürüyor · ✅ bitti · ⚠️ sorun var

## Kilometre taşları

| Saat | Kilometre taşı | Kontrol eden |
|---|---|---|
| 21.00 | **KT0:** APK telefonda açılıyor, mikrofon izni alıyor, ses paketini çözüyor | 3. kişi |
| 00.30 | **KT1:** Laptoptan yayın → uçak modundaki APK günlük planı açıyor, matematik + elde ipucu çalışıyor | Herkes |
| 07.00 | **KT2:** Özellik dondurma, sadece hata düzeltme | Eren |
| 10.00 | **Uygulama bitti**, son APK demo telefonlarında | 3. kişi |
| 12.00 | **Sunum dosyası yüklendi** | Eren |
| 16.00 | **Sunum** | Herkes |

## Mali — İçerik ve öğrenme motoru (`shared/yanki/seed/`, `shared/yanki/content/`)

| # | Görev | Öncelik | Bitiş | Bağımlı | Durum |
|---|---|---|---|---|---|
| M1 | Ollama + `gemma3:4b` kurulumu, Türkçe JSON denemesi | P0 | 20.45 | | 🔄 |
| M2 | waver ses testi: kısa mesaj, `[A] Fast` protokol, 10 deneme, sonuçları yaz | P0 | 21.00 | | ⚠️ ilk denemede uzun ve kayıplı |
| M3 | MEB 4. sınıf kazanım listesi (Matematik, Türkçe, Fen), kazanım kodlarıyla | P0 | 21.30 | | ⬜ |
| M4 | Matematik soru üreteçleri: toplama, çıkarma, çarpma (tohumla) + `checkAnswer` | P0 | 23.30 | M3 | ⬜ |
| M5 | `diagnose`: elde hatası teşhisi, ipucu, ara soru (35 + 27 = 52) | P0 | 00.30 | M4 | ⬜ |
| M6 | `buildDailyPlan(paket, ilerleme)`: önce sadece matematik | P0 | 00.30 | M4 | ⬜ |
| M7 | Türkçe ve Fen soru bankası (JSON): 10'ar soru, doğru cevap, 3 çeldirici, çeldiriciye bağlı ipucu | P1 | 03.00 | M3 | ⬜ |
| M8 | `updateProgress` + kişisel tekrar kuralı (başarısı düşük konudan ek soru) | P1 | 04.00 | M6 | ⬜ |
| M9 | Ek teşhisler: onluk bozma, basamak karıştırma, çarpım tablosu | P1 | 05.00 | M5 | ⬜ |
| M10 | 100 üretilen soruda hata kontrolü (ölçüm tablosu için) | P1 | 07.00 | M4 | ⬜ |
| M11 | Sunum için kaynaklı afet verileri (MEB, UNICEF, AFAD linkli) | P1 | 10.00 | | ⬜ |

## 3. kişi — Öğrenci uygulaması / APK (`ogrenci-app/`, `shared/yanki/wave.ts`)

| # | Görev | Öncelik | Bitiş | Bağımlı | Durum |
|---|---|---|---|---|---|
| A1 | APK iskeleti: Vite + React + Capacitor, mikrofon izni, GitHub'da otomatik APK derleme | P0 | 21.00 | | ⬜ (Claude kurabilir) |
| A2 | `wave.ts`: ggwave ile `sendPacket`, `listen`, `packetToWav` | P0 | 22.00 | | ⬜ |
| A3 | **KT0 testi:** APK'da mikrofonla paket çözme, Mali'nin telefonunda | P0 | 22.00 | A1, A2 | ⬜ |
| A4 | Paketi elle yapıştırma kutusu (ses çalışmazsa yedek) | P0 | 23.00 | A1 | ⬜ |
| A5 | Ekranlar: kanal girişi → dinleme → günlük plan → soru → ipucu → gün sonu | P0 | 00.30 | A1, M4–M6 (o zamana kadar sabit örnek sorular) | ⬜ |
| A6 | İlerlemeyi kaydetme (`localStorage`), yarım kalan planı sürdürme | P1 | 03.00 | M8 | ⬜ |
| A7 | Çevrimdışı takvim: yayın gelmezse ertesi günü kendisi açar | P1 | 04.00 | A6 | ⬜ |
| A8 | Sesli yönerge (Capacitor TTS eklentisi) | P1 | 05.00 | A5 | ⬜ |
| A9 | Demo profilleri: Telefon A "çarpmada zayıf", Telefon B temiz | P1 | 06.00 | A6 | ⬜ |
| A10 | Son APK, iki demo telefonuna kurulum, uçak modu kontrolü | P0 | 09.00 | | ⬜ |

## Eren — Öğretmen paneli, yapay zekâ, sunum (`src/app/ogretmen/`, `src/app/api/yanki/`, `src/lib/ai.ts`)

| # | Görev | Öncelik | Bitiş | Bağımlı | Durum |
|---|---|---|---|---|---|
| E1 | `/ogretmen` sayfası: plan formu (sınıf, zorluk, ders başına soru sayısı, odak, kanal) | P0 | 22.00 | | ⬜ |
| E2 | `ai.ts`'e Ollama desteği + `/api/yanki/plan` (cümle → form) | P0 | 23.00 | M1 | ⬜ |
| E3 | Önizleme (motorla aynı sorular) + "Yayınla" (3 kez çal) | P0 | 00.30 | A2, M6 | ⬜ |
| E4 | Yayını `.wav` olarak indirme | P1 | 02.00 | A2 | ⬜ |
| E5 | `/api/yanki/ipucu`: hata türüne ipucu önerisi, öğretmen onayı | P1 | 04.00 | E2 | ⬜ |
| E6 | Ölçümler: `03-test-ve-demo.md` tablosu, `docs/olcumler.md` | P1 | 07.00 | KT1 | ⬜ |
| E7 | Demo provası 1 + yedek demo videosu | P0 | 09.00 | KT1 | ⬜ |
| E8 | Sunum slaytları ve yükleme | P0 | 12.00 | E6, M11 | ⬜ |
| E9 | Demo provası ×3, jüri soruları | P0 | 15.30 | E8 | ⬜ |

## Ortak

| # | Görev | Kim | Öncelik | Bitiş | Durum |
|---|---|---|---|---|---|
| O1 | Planlama PR'ını (#1) merge et, herkes `git pull` | Eren | P0 | 20.45 | ⬜ |
| O2 | Ses paketini kısaltma (34 → ~12 karakter) waver sonucuna göre | Claude / 3. kişi | P0 | 21.30 | ⬜ |
| O3 | Dönüşümlü uyku: herkes en az 2 saat, aynı anda en fazla bir kişi | Herkes | | 01.00–07.00 | ⬜ |
