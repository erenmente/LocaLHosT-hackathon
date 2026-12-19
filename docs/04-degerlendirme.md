# YANKI AI — Teknik değerlendirme ve jüri hazırlığı

> Öneri belgesinin 14. bölümündeki soruların kısa cevapları. **[Ölçüldü]** yazmayan her sayı tahmindir. Ölçtükçe `olcumler.md`'ye yazıp burayı güncelleyin.

## 1. Uygulanabilirlik

| Bileşen | Durum |
|---|---|
| Şablon + parametre komutunu sesle göndermek (10–40 bayt) | Uygulanabilir. ggwave bunun için yapılmış. Gürültüde ölçülmeli |
| Telefonda aynı tohumdan aynı soruları üretmek | Kesin çalışır, saf yazılım |
| SVG ile kesir/sayı doğrusu çizimi | Kesin çalışır |
| Yerel küçük modelin şablon seçmesi | Çalışır, Türkçe kalitesi denenmeli. Kural tabanlı yedek şart |
| QR ile cevap toplama | Çalışır. Çok kartı aynı anda okumak zor, tek tek taranır |
| 100 kelimelik serbest metni sesle aktarmak | **Deney gerektirir**, hackathonda yapılmayacak |
| Akustik geri dönüş (telefondan öğretmene ses) | **Deney gerektirir**, çakışma sorunu var, kapsam dışı |

## 2–3. Hız ve 100 kelimelik metin hesabı

- 100 Türkçe kelime ≈ 750 karakter ≈ **~800 bayt** UTF-8 (ç, ğ, ı, ö, ş, ü 2 bayt).
- Genel sıkıştırma (brotli/zstd) kısa metinde ~%50–60'a, Türkçe ortak sözlükle ~%35–45'e inebilir → **~300–450 bayt** (tahmin, denenmeli).
- 5 sn için gereken net hız: sıkıştırmasız 160 B/s (~1,3 kbps), sıkıştırmalı 60–90 B/s (~0,5–0,7 kbps).
- 10 sn için: sıkıştırmasız 80 B/s, sıkıştırmalı 30–45 B/s.
- Hata düzeltme payı (~%25) ve başlangıç sinyali eklenince ham hız daha da yüksek olmalı.
- ggwave 8–16 B/s → sıkıştırmalı metin bile **20–55 sn**. Ayrıca ggwave tek seferde en fazla 140 bayt taşır, parçalamak gerekir.
- **Sonuç:** ggwave ile mümkün değil. OFDM tabanlı modemlerle yakın mesafede teorik olarak mümkün, gürültülü sınıfta ölçülmeden iddia edilemez. Bu yüzden şablon + komut yaklaşımı doğru tercih.

Hızlandırma yolları: daha geniş bant (OFDM, çok taşıyıcı), daha kısa komut (ikili kodlama, ~10 bayt), ortak sözlük, aynı anda birden fazla frekans kanalı.

## 4. ggwave alternatifleri (açık kaynak)

- **Quiet / quiet-js** (libquiet, liquid-dsp tabanlı): tarayıcıda çalışır, kendi belgelerine göre ~7 kbps'e varan profilleri var. [github.com/quiet/quiet-js](https://github.com/quiet/quiet-js)
- **minimodem**: klasik FSK (Bell 103/202, 300–1200 bps), Linux komut satırı.
- **amodem**: Python, OFDM, kablolu bağlantıda yüksek hız, havada daha zor.
- Kapalı kaynak örnek: **Chirp** (Sonos 2020'de satın aldı). [Wikipedia](https://en.wikipedia.org/wiki/Chirp_(company))

## 5. Sıkıştırma mı, şablon mu?

- **Şablon komutu:** içerik önceden yüklenebiliyorsa (matematik, alıştırma, sınav). Saniyeler sürer, çok güvenilir. MVP bu.
- **Kayıpsız sıkıştırılmış metin:** içerik önceden bilinmiyorsa (duyuru, öğretmenin yazdığı kısa not, isim listesi). Yavaş, ama gerekli olabilir. Gelecek sürüm.

## 6. Yapay zekânın ölçülebilir katkısı

| Aşama | Nasıl ölçülür |
|---|---|
| İstekten etkinlik hazırlama | Öğretmenin etkinliği hazırlama süresi (elle vs. YZ ile). Model önerisinin doğrulamadan ilk seferde geçme oranı |
| Cevap dağılımından kavram yanılgısı bulma | Öğretmenin seçtiği teşhis ile modelinkinin örtüşme oranı |
| Takip etkinliği | Takip sonrası doğru cevap oranındaki artış |

## 7. Farkımız

Kolibri, RACHEL, Internet-in-a-Box gibi çevrimdışı eğitim sistemleri **yerel Wi-Fi sunucusu** kurar. Plickers basılı kartla cevap toplar ama internetli. Biz: altyapı kurmadan **tek ses yayınıyla bire-çok başlatma**, **yerel yapay zekâyla öğretmene içerik hazırlatma** ve telefonsuz öğrenciyi kartla dahil etme. Ses paketinin ileride radyo/TV'ye gömülebilmesi afet için ayırt edici.

## 8. Gürültüde güvenilirlik

Artırmak: yayını 3 kez tekrar, CRC ile bozuk paketi reddetme, telefonu hoparlöre yakın tutma, ggwave'in daha yavaş ama dayanıklı protokolü, gerekirse ultrason yerine duyulabilir bant. Ölçmek: 03 belgesindeki tablo (mesafe × gürültü × 20 deneme).

## 9. Ses vs Bluetooth, QR, yerel Wi-Fi

| | Ses | Bluetooth | QR | Yerel Wi-Fi |
|---|---|---|---|---|
| Eşleştirme | Yok | Var | Yok | Ağa bağlanma |
| Bire-çok, aynı anda | Evet | Sınırlı | Herkes ekranı görmeli | Evet |
| Ek donanım | Yok | Yok | Projektör/büyük ekran | Modem + enerji |
| Hız | Çok düşük | Orta | Yüksek | Çok yüksek |
| Radyo/TV'ye gömülebilir | **Evet** | Hayır | Hayır (TV ekranında olur) | Hayır |

Dürüst cevap: QR güçlü bir rakip, bu yüzden yedek olarak ekledik. Sesin asıl avantajı görüş hattı istememesi ve yayın kanallarına taşınabilmesi.

## 10. Eşitliğe doğrudan katkı yapan özellikler

- Görme engelli öğrenci için sesli grafik ve titreşim (aynı derse aynı anda katılım)
- Telefonu olmayan öğrenci için basılı kart
- Aynı soru setinde seviyeye göre kolaylaşan alıştırma
- Gelecekte: ana dil paketi (Kürtçe, Arapça), radyo ile köylere yayın

## 11. MVP

`01-plan.md`, bölüm 4. Özetle: kesir pizzası + ses yayını + uçak modu + yerel model önerisi (P0), kartla toplama + YZ analizi + sesli mod (P1).

## 12. Jürinin sorabileceği sorular

| Soru | Cevap |
|---|---|
| "Uygulama zaten telefonda, neden ses? QR yetmez mi?" | QR'ı da yaptık. Ses görüş hattı istemez, radyo/TV'ye gömülebilir. Ölçüm tablosunda ikisini karşılaştırdık |
| "Uygulama telefona nasıl yüklendi? İnternet yokken?" | Afetten önce veya bir kez internete erişildiğinde. Gelecekte öğretmenden öğrenciye yerel aktarım. Dürüst sınır |
| "Öğrencilerin telefonu var mı?" | Herkesin yok, bu yüzden kartla cevap. Ailenin tek telefonu da yeter |
| "Küçük model yanlış soru üretirse?" | Model sadece şablon ve parametre önerir, yazılım doğrular, öğretmen onaylar. Model soru metni yazmaz |
| "Elektrik yok, laptop nasıl çalışıyor?" | Laptop + powerbank birkaç ders yeter. Güneş paneli gelecek sürüm |
| "Gürültülü çadırda çalışır mı?" | Ölçtüğümüz sonuçları gösteriyoruz (alım oranı, tekrar sayısı) |
| "Başka biri sahte yayın yaparsa?" | Oturum numarası ve CRC var. İmza (gerçek güvenlik) gelecek sürüm |
| "Neden yapay zekâ gerekli?" | Afette öğretmen sayısı az, kalabalık karma sınıf. Etkinlik hazırlama ve yanılgı teşhisi süresini kısaltıyor |
| "Gizlilik?" | Öğrenci verisi telefonda kalır, öğretmen sadece toplu dağılımı görür |

## 13. Sadeleştirme (neleri çıkardık)

FastAPI, Flutter, SQLite, OpenCV/ArUco, SymPy, OFDM/Reed–Solomon, mesh, akustik geri dönüş. Hepsinin yerine mevcut Next.js iskeleti, QR ve TypeScript doğrulaması.

## 14. Benzer projeler

- [Kolibri](https://learningequality.org/kolibri/) (Learning Equality): çevrimdışı eğitim platformu, yerel ağ ile dağıtım
- [RACHEL](https://worldpossible.org/) (World Possible): internetsiz eğitim içeriği sunucusu
- [Plickers](https://get.plickers.com/): basılı kartlarla sınıf yoklaması (internetli)
- Google Tone (2015): Chrome eklentisi, adresleri sesle paylaşıyordu
- [Chirp](https://en.wikipedia.org/wiki/Chirp_(company)): ticari ses ile veri aktarımı, 2020'de Sonos aldı

Hiçbiri ses yayını + yerel yapay zekâ + telefonsuz kart birleşimini afet sınıfı için yapmıyor (bildiğimiz kadarıyla, sunumdan önce bir kez daha arayın).

## 15. Sosyal girişime dönüşmesi

AFAD, UNICEF, Milli Eğitim gibi kurumlarla afet eğitim kitine (laptop + powerbank + basılı kart + önceden yüklü telefon uygulaması) dönüşebilir. Açık kaynak şablon kataloğu, gönüllü öğretmenlerin şablon eklemesi, radyo istasyonlarıyla ortaklık. Gelir: kurum lisansı ve kit satışı, öğrenciye ücretsiz.
