# YANKI AI — Ses dalgalarıyla internetsiz yapay zekâ destekli eğitim ağı

> Ekibin ilk proje önerisi, olduğu gibi saklanır. 19 Ara kararıyla ana hikâye SEED oldu (`00-oneri-seed.md`), buradaki sınıf modu zaman kalırsa yapılacak. 14. bölümdeki soruların cevapları `04-degerlendirme.md`'de.

**Durum** — Eğitimde fırsat eşitliği hackathonu için proje önerisi. Aşağıdaki hız ve kapasite değerleri henüz gerçek cihazlarda doğrulanmamış hedeflerdir.

## 1. Amaç

Öğretmen tek bir kısa ses yayınıyla sınıftaki cihazlarda etkileşimli bir ders başlatır. Öğrenciler internet, SIM kart, Bluetooth veya Wi-Fi kullanmadan aynı kazanım üzerinde kendi seviyelerinde çalışır. Öğretmen cevapları toplar ve yerel yapay zekânın önerisiyle bir sonraki etkinliği seçer.

## 2. Hedeflenen sorunlar

- Afet sonrasında iletişim altyapısının kesilmesi
- Kırsal okullarda bağlantı ve donanım eksikliği
- Mobil veri maliyeti ve öğrenci başına cihaz yetersizliği
- Kalabalık sınıflarda farklı öğrenme düzeylerine ve erişilebilirlik ihtiyaçlarına uygun materyal hazırlama güçlüğü

## 3. Çalışma mantığı

### Öğretmen cihazı

Öğretmen bilgisayarında çevrimdışı çalışan modele bir istek verir.

> 6. sınıf için kesirleri günlük hayattan örneklerle anlatan beş soruluk bir etkinlik hazırla.

Model, öğrenci uygulamasında bulunan şablonlardan uygun olanı seçer ve parametreleri önerir. Yazılım değerleri doğrular. Öğretmen önizlemeyi onayladığında bilgisayar komutu ses sinyaline dönüştürüp hoparlörden yayınlar.

### Öğrenci cihazı

Öğrenci önceden kurulmuş uygulamada dinleme modunu açar. Uygulama mikrofonla sinyali alır, paketi çözer, bütünlüğünü ve şablon sürümünü denetler. Uyumluysa etkinliği yerel kaynaklarla oluşturur. Alım başarısızsa yeniden dinleme veya QR kod seçeneği sunar.

**Ön koşul:** Uygulama, ders şablonları, sözlükler ve gerekli görseller ilk kullanımdan önce cihazlara yüklenmelidir. USB veya yerel ağ bu hazırlıkta kullanılabilir.

## 4. Anlamsal veri aktarımı

[ggwave belgelerinde](https://github.com/ggerganov/ggwave) belirtilen yaklaşık 8–16 bayt/saniye hızında 700–900 baytlık bir metnin ham aktarımı yaklaşık 44–113 saniye sürer. YANKI, ortak içerik kütüphanesiyle bu yükü azaltmayı hedefler.

Örnek etkinlik komutunun okunabilir gösterimi:

```json
{ "subject": 1, "grade": 6, "topic": 12, "template": 3, "difficulty": 2, "questions": 5, "seed": 42 }
```

Sabit alan sırasıyla her değer bir bayta sığarsa örnek veri gövdesi şu olur:

```text
01 06 0C 03 02 05 2A
```

Bu yedi bayta sürüm, oturum, paket kimliği ve doğrulama alanları henüz dahil değildir. Aynı şablon sürümü ve aynı üretim tohumu, cihazların ortak soru dizisini yeniden oluşturmasını sağlar. Ortak sınavda sorular sabit kalır. Alıştırma modunda zorluk yerel olarak uyarlanabilir.

**Sınır:** Bu yöntem serbest yazılmış 100 kelimelik bir metni birebir yeniden üretmez. Birebir aktarım ayrı bir deney olarak kayıpsız sıkıştırma, parçalama ve yeniden birleştirme ile sınanmalıdır.

## 5. Görsellerin matematiksel temsili

| İçerik | Örnek komut | Yerel çıktı |
|---|---|---|
| Parabol | `PARABOLA\|1\|0\|-4` | y = x² − 4 grafiği |
| Üçgen | `TRI\|0,0\|4,0\|0,3` | Üç köşeden çizilen dik üçgen |
| Kesir | `PIZZA\|8\|3` | Sekiz dilimin üçü seçili pizza |

Komutlar okunabilir örneklerdir. Uygulama bunları SVG veya Canvas üzerinde etkileşimli olarak çizer. Serbest fotoğraflar bu yöntemle temsil edilemez.

## 6. Yapay zekânın görevleri

- Öğretmenin doğal dil isteğini müfredata uygun şablon ve parametrelerle eşleştirmek.
- Soru ve etkinlik önermek, sınıfın cevap dağılımından olası kavram yanılgılarını belirlemek.
- Öğretmene alternatif anlatım ve takip sorusu önermek.
- Mevcut dil ve erişilebilirlik seçeneklerini ihtiyaca göre seçmek.

Model öğretmen bilgisayarında çalışır. Matematiksel doğrulama, paket kodlama ve çizimi belirli kurallarla çalışan yazılım üstlenir. Son kararı öğretmen verir.

## 7. Çevrimdışı kişiselleştirme

| Öğrenci ihtiyacı | Sunulabilecek seçenek |
|---|---|
| Başlangıç düzeyi | Görsel örnek ve adım adım ipucu |
| Orta düzey | Standart alıştırma |
| İleri düzey | Çok adımlı problem |
| Görme engeli | SONARA ile sesli grafik ve desteklenen cihazlarda titreşim |
| Farklı ana dil | Önceden yüklenmiş dil paketi |
| Okuma güçlüğü | Sade metin ve sesli anlatım |

Öğrenme geçmişi öğrencinin cihazında tutulur. Sınıf değerlendirmesinde mümkün olduğunca toplu sonuçlar kullanılır.

## 8. Geri bildirim

1. **Fiziksel kartlar:** Telefonu olmayan öğrenciler yanıtı gösterecek yönde desenli kart kaldırır. Öğretmenin kamerası kartları tarar. İlk prototip için önerilen yöntem budur.
2. **Optik kodlar:** Öğrenci ekranında beliren cevap kodları kamerayla taranır.
3. **Akustik dönüş:** Cihazlar sırayla kısa ses paketleri gönderir. Çakışma ve toplam bekleme süresi test edilmelidir.

## 9. Teknik mimari

```mermaid
flowchart TD
    A["Öğretmenin isteği"] --> B["Yerel model ve şablon seçimi"]
    B --> C["Doğrulama ve öğretmen onayı"]
    C --> D["İkili kodlama ve ses yayını"]
    D --> E["Mikrofon ve paket kontrolü"]
    E --> F["Yerel etkinlik motoru"]
    F --> G["Öğrenci yanıtları"]
    G --> H["Kamera ile toplama"]
    H --> I["Sınıf analizi ve öneri"]
    I --> B
```

## 10. Aday teknolojiler

| Teknoloji | Görev |
|---|---|
| Python, FastAPI | Öğretmen bilgisayarındaki yerel servis |
| React, TypeScript | Öğretmen paneli |
| Flutter veya yerel Android | Öğrenci uygulaması |
| ggwave | İlk sesli aktarım deneyi |
| FSK, OFDM, Reed–Solomon | Modülasyon ve hata düzeltme seçenekleri |
| Ollama veya llama.cpp, küçük nicemlenmiş dil modeli | Çevrimdışı çıkarım |
| SQLite | Yerel kayıtlar |
| OpenCV, ArUco | Cevap kartları |
| SymPy | Matematiksel doğrulama |
| SVG, Canvas, Web Audio API | Görsel ve sesli etkileşim |

## 11. Teknik hedefler ve test planı

- 10–40 baytlık komutların birkaç saniyede ulaşmasını hedefle. Yayın başlangıcından etkinliğin açılmasına kadar süreyi ölç.
- Farklı telefonlarda, mesafelerde ve gürültü düzeylerinde ilk denemede doğru alım oranını ve gereken tekrar sayısını kaydet.
- Tek yayını kaç cihazın aynı anda aldığını ölç. Uçak modunda Wi-Fi ve Bluetooth'un da kapalı olduğunu doğrula.
- Eksik şablon, bozuk paket ve yinelenen yayınları dene. Yanlış etkinliğin sessizce açılmasını önle.
- Aynı etkinliği QR kodla da başlat. Hız, kullanım kolaylığı ve erişilebilirlik açısından karşılaştır.
- Öğrencilerin etkinlik öncesi ve sonrası eşdeğer sorulara verdikleri cevapları karşılaştır.

## 12. Gelecek sürümler

Radyo üzerinden komut yayını, cihazlar arası aktarma ağı, güneş enerjili eğitim istasyonları, çok dilli içerikler, SONARA entegrasyonu, yüksek hızlı akustik modem ve sanal laboratuvarlar araştırılabilir. İlk sürüm tek yönlü yayın kullanır. Cihazların birbirine veri ilettiği bir mesh ağı henüz kapsamda değildir.

## 13. Hackathon demosu

1. Bilgisayar ve telefonların ağ bağlantılarını kapatın. Önceden yüklenen içerikleri açıklayın.
2. Jüriden bir sayı isteyin. Örneğin −4 seçilirse yerel modelden y = x² − 4 etkinliğini hazırlamasını isteyin.
3. Öğretmen önizlemeyi onaylasın. Kısa ses sinyaliyle iki telefonda aynı grafiği açın.
4. Bir cihazda görsel grafiği, diğerinde sesli keşfi gösterin.
5. Jüri üyelerinden gerçek kök sayısını kartla bildirmelerini isteyin. Kamerayla sonuçları toplayın.
6. Yerel modelin cevaplara göre önerdiği takip etkinliğini gösterin. Süreyi ve başarılı alıcı sayısını paylaşın.
