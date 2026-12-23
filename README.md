# YANKI AI

**İnternet yok, okul yok, ders devam ediyor.**

YANKI AI, afet sonrası okula gidemeyen ve interneti olmayan 4. sınıf öğrencileri için geliştirildi. Öğretmen günlük planı laptopunda hazırlar, plan 12 baytlık bir komut olarak **ses sinyaliyle** telefona ulaşır. Telefondaki uygulama bu komutu internetsiz olarak matematik, Türkçe ve fen sorularına dönüştürür.

Doğu Anadolu Hackathon'26'da, "Eğitim Eşitliğinde Yapay Zeka" temasıyla LocaLHosT ekibi tarafından yapıldı.

## Hangi sorunu çözüyor?

6 Şubat 2023 depremleri 11 ilde yaklaşık 3,9 milyon öğrenciyi etkiledi ([MEB](https://www.meb.gov.tr/6-subat-depremlerinin-birinci-yilinda-yapilan-egitim-seferberligi/haber/32458/tr)). Okulla birlikte elektrik ve internet de kesildiğinde uzaktan eğitim çalışmıyor. YANKI AI, elde kalan iki şeyle yetiniyor: bir hoparlör ve bir telefon. Kullandığımız verilerin kaynakları [burada](docs/06-afet-verileri.md).

## Videolar

### Plan telefona sesle nasıl geçiyor?

[![Laptop planı hoparlörden yayınlıyor, telefon sesi dinleyip soruları açıyor](docs/medya/sesle-aktarim.webp)](docs/medya/yanki-sesle-aktarim-demo.mp4?raw=true)

⬇️ [Sesli demo videosunu indir (19 sn, 3 MB)](docs/medya/yanki-sesle-aktarim-demo.mp4?raw=true)

### Uygulamanın öne çıkan özellikleri

[![Öğrenci uygulaması yanlışın nedenini bulup ipucu veriyor](docs/medya/telefon-ipucu.jpg)](docs/medya/yanki-ozellik-tanitimi.mp4?raw=true)

⬇️ [Özellik tanıtım videosunu indir (48 sn, sessiz, 3 MB)](docs/medya/yanki-ozellik-tanitimi.mp4?raw=true)

## Nasıl çalışır?

1. **Öğretmen planlar.** Sınıfın durumunu bir cümleyle yazar. Laptoptaki yerel model (Ollama) soru sayısını, zorluğu ve odağı önerir. Son sözü öğretmen söyler.
2. **Ses taşır.** Plan hoparlörden, ses kaydından ya da radyodan yayınlanır ([ggwave](https://github.com/ggerganov/ggwave)). Bir telefon aldığı planı başka bir telefona yine sesle aktarabilir.
3. **Telefon soruları kurar.** Android uygulaması soruları kendi içindeki kütüphaneden üretir.
4. **Çocuk ipucuyla ilerler.** Uygulama yanlışın nedenini bulur (örneğin eldeyi unutma), ona göre ipucu verir ve seviyeyi çocuğa göre ayarlar.

| Öğretmen paneli | Öğrenci uygulaması |
|---|---|
| ![Öğretmen paneli: yapay zekâ laptopta, internetsiz](docs/medya/panel-yapay-zeka.jpg) | ![Öğrenci uygulaması: plan telefonda, internet olmadan](docs/medya/telefon-plan.jpg) |
| ![Öğretmen paneli: bir haftalık ders tek seste](docs/medya/panel-haftalik-program.jpg) | ![Öğrenci uygulaması: seviye çocuğa göre ayarlanır](docs/medya/telefon-seviye.jpg) |

## Yapay zekâ nerede, nerede değil?

Yapay zekâ yalnızca planın sayılarını önerir, soru metni yazmaz. Her öneri kurallara göre doğrulanır, öğretmen isterse formu elle doldurur. Matematik sorularını ve cevaplarını kod üretir; Türkçe ve fen soruları hazır soru bankasından gelir.

- Ürettiğimiz 36.210 soruluk ölçümde hatalı soru çıkmadı ([ölçümler](docs/olcumler.md)).
- Yerel model (`gemma3:4b`), daha önce görmediği 12 öğretmen cümlesinin 10'unda formu tam doğru doldurdu ([deneme](docs/m1-ollama-denemesi.md)).

## Kendin dene

Node.js 22 veya üstü gerekir. Hesap, API anahtarı ya da `.env` dosyası gerekmez.

**Öğretmen paneli**

```bash
git clone https://github.com/erenmente/LocaLHosT-hackathon.git
cd LocaLHosT-hackathon
npm install
npm run dev
```

Panel http://localhost:3000 adresinde açılır. Yapay zekâ önerisi için [Ollama](https://ollama.com) kurup `ollama pull gemma3:4b` komutunu çalıştır. Ollama olmadan da planı elle hazırlayıp yayınlayabilirsin.

**Öğrenci uygulaması (tarayıcıda)**

Panel açıkken ikinci bir terminalde, depo klasöründe:

```bash
cd ogrenci-app
npm install
npm run dev
```

http://localhost:5173 adresini aç, mikrofona izin ver ve panelde görünen kanal numarasını gir. Uygulamada dinlemeyi başlat, sonra panelden "Sesle yayınla"ya bas.

**Öğrenci uygulaması (Android)**

Node.js 24, JDK 21 ve Android SDK 37 gerekir. `ogrenci-app` klasöründe:

```bash
npm run build
npx cap sync android
cd android
./gradlew assembleDebug
```

APK `android/app/build/outputs/apk/debug/` klasöründe oluşur. Android 8.0 ve üstünde çalışır.

## Depoda ne nerede?

| Klasör | İçerik |
|---|---|
| `src/` | Öğretmen paneli (Next.js, Tailwind) |
| `ogrenci-app/` | Öğrenci uygulaması (React, Vite, Capacitor) |
| `shared/yanki/` | Ses paketi, soru üretimi, hata teşhisi ve konu anlatımları; iki uygulama da kullanır |
| `docs/` | [Mimari](docs/02-mimari.md), [ölçümler](docs/olcumler.md) ve [diğer belgeler](docs/README.md) |

Testler: kök klasörde ve `ogrenci-app` içinde `npm test`.

## Şu anki sınırlar

- Bu bir hackathon prototipi. İçerik yalnızca 4. sınıfı ve müfredatın bir bölümünü kapsıyor.
- Uygulamanın afetten önce telefona kurulmuş olması gerekiyor.
- Ses aktarımı çalışıyor, ama mesafe ve gürültüye göre başarı oranını henüz sistemli ölçmedik.

## Ekip

[Eren Mente](https://github.com/erenmente) (öğretmen paneli, yerel yapay zekâ), [Mehmet Ali Kara](https://github.com/mehmetalikaraa) (içerik, öğrenme motoru), [Enes Aladağ](https://github.com/enesaladagg) (öğrenci uygulaması)
