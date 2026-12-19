# YANKI AI — Teknik değerlendirme ve jüri hazırlığı

> İlk önerinin (`00-oneri-wave.md`) 14. bölümündeki soruların kısa cevapları, ana hikâye SEED'e göre güncellendi. **[Ölçüldü]** yazmayan her sayı tahmindir. Ölçtükçe `olcumler.md`'ye yazıp burayı güncelleyin.

## 1. Uygulanabilirlik

| Bileşen | Durum |
|---|---|
| Günlük plan komutunu sesle göndermek (~34 bayt) | Uygulanabilir. ggwave bunun için yapılmış. Gürültüde ölçülmeli |
| Telefonda aynı tohumdan aynı soruları üretmek | Kesin çalışır, saf yazılım |
| Matematik hata teşhisi (elde, onluk bozma) | Kesin çalışır, kurallı |
| ggwave'in APK (WebView) içinde mikrofonla çalışması | **İlk iş test edilecek** (21.00) |
| Yerel küçük modelin plan önermesi | Çalışır, Türkçe kalitesi denenmeli. Kural tabanlı yedek şart |
| 100 kelimelik serbest metni sesle aktarmak | **Deney gerektirir**, hackathonda yapılmayacak |
| Akustik geri dönüş (telefondan öğretmene ses) | **Deney gerektirir**, kapsam dışı |
| Gerçek FM radyo yayınında paketin korunması | **Deney gerektirir**. Hackathonda kayıttan çalma ve WhatsApp sesli mesajıyla yaklaşık olarak deneniyor |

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
| Öğretmenin cümlesinden günlük plan | Plan hazırlama süresi (elle vs. YZ ile). Model önerisinin doğrulamadan ilk seferde geçme oranı |
| İpucu ve ara soru hazırlama | Öğretmenin değiştirmeden onayladığı öneri oranı |
| İpucu sonrası öğrenme (telefonda, kurallı) | İpucundan sonra takip sorusundaki doğru oranı |

## 7. Farkımız

Kolibri, RACHEL, Internet-in-a-Box gibi çevrimdışı eğitim sistemleri **yerel Wi-Fi sunucusu** kurar. Plickers basılı kartla cevap toplar ama internetli. Biz: altyapı kurmadan, **radyo, anons hoparlörü veya ses kaydıyla** taşınabilen birkaç saniyelik bir sinyalle öğretmenin evdeki çocuğun gününü yönlendirmesi; **yerel yapay zekâyla** plan hazırlama; telefonda **hatanın nedenine göre** ipucu. İçerik bir kez yüklenir, sonra internet hiç gerekmez.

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

Dürüst cevap: aynı odadaysak QR güçlü bir rakip. SEED'de öğretmen ve çocuk aynı yerde değil: sesin asıl avantajı radyo, anons ve kayıtla **uzağa** taşınabilmesi.

## 10. Eşitliğe doğrudan katkı yapan özellikler

- Okula gidemeyen çocuğun öğretmeniyle bağının kopmaması
- Hatanın nedenine göre ipucu (evde yardım edecek yetişkin olmasa da)
- Aynı yayından her çocuğa kendi eksiğine göre tekrar
- Sesli yönerge (okuma güçlüğü, P1)
- Gelecekte: ana dil paketi (Kürtçe, Arapça), radyo ile köylere yayın

## 11. MVP

`01-plan.md`, bölüm 3. Özetle: öğretmen paneli + yerel model planı + ses yayını + APK'da matematik ve elde ipucu (P0); Türkçe/fen, kişisel tekrar, kayıtla yayın, çevrimdışı takvim (P1).

## 12. Jürinin sorabileceği sorular

| Soru | Cevap |
|---|---|
| "İçerik zaten telefondaysa ses yayını neden gerekli?" | Öğretmen uzaktan günün konusunu, zorluğu, tekrar edilecek konuyu ve ortak sınavı değiştirebiliyor. Yayın kaçarsa telefon kendi takvimiyle devam ediyor |
| "Neden QR değil?" | QR aynı odada olmayı ister. Ses radyo, anons ve kayıtla uzağa gider |
| "Uygulama telefona nasıl yüklendi? İnternet yokken?" | Afetten önce veya bir kez internete erişildiğinde. Gelecekte öğretmenden öğrenciye yerel aktarım. Dürüst sınır |
| "Öğrencilerin telefonu var mı?" | Ailenin tek telefonu yeter, akşam o telefonla çalışılabilir. Ucuz Android telefonda çalışacak şekilde tasarlandı |
| "Küçük model yanlış soru üretirse?" | Model soru yazmaz, sadece plan (sayılar) önerir. Sorular onaylı kütüphaneden ve kodla üretilir, öğretmen önizlemeyi onaylar |
| "Öğretmen çocuğun durumunu nasıl öğreniyor?" | Radyo tek yönlü. Çocuk bir görevliye ulaşınca telefondaki özet aktarılır (P2). Bunu dürüstçe sınır olarak söylüyoruz |
| "Elektrik yok, laptop nasıl çalışıyor?" | Laptop + powerbank birkaç ders yeter. Güneş paneli gelecek sürüm |
| "Gürültülü çadırda / radyoda çalışır mı?" | Ölçtüğümüz sonuçları gösteriyoruz (alım oranı, tekrar sayısı) |
| "Başka biri sahte yayın yaparsa?" | Kanal numarası ve CRC var. İmza (gerçek güvenlik) gelecek sürüm |
| "Neden yapay zekâ gerekli?" | Afette öğretmen az, öğrenci dağınık. Plan ve ipucu hazırlama süresini kısaltıyor. Telefondaki kişiselleştirme bilerek kurallı: hızlı, güvenilir, ucuz telefonda çalışır |
| "Gizlilik?" | Yayında isim veya bireysel sonuç yok. İlerleme telefonda kalır |
| "Uygulama bir web sitesini paketlemek değil mi?" | İnternetsiz çalışan, izinleri olan gerçek bir Android uygulaması. Öğretmen tarafıyla ortak kod için bu yolu seçtik |

## 13. Sadeleştirme (neleri çıkardık)

FastAPI, Flutter, SQLite, OpenCV/ArUco, SymPy, OFDM/Reed–Solomon, mesh, akustik geri dönüş, sınıf içi kamera toplama (P2), 5 yerine 3 ders, tek sınıf. Yerine: Next.js öğretmen paneli, Capacitor APK, ortak TypeScript kodu.

## 14. Benzer projeler

- [Kolibri](https://learningequality.org/kolibri/) (Learning Equality): çevrimdışı eğitim platformu, yerel ağ ile dağıtım
- [RACHEL](https://worldpossible.org/) (World Possible): internetsiz eğitim içeriği sunucusu
- [Plickers](https://get.plickers.com/): basılı kartlarla sınıf yoklaması (internetli)
- Google Tone (2015): Chrome eklentisi, adresleri sesle paylaşıyordu
- [Chirp](https://en.wikipedia.org/wiki/Chirp_(company)): ticari ses ile veri aktarımı, 2020'de Sonos aldı

Hiçbiri ses/radyo ile günlük plan + yerel yapay zekâ + hata teşhisli kişisel tekrar birleşimini afet için yapmıyor (bildiğimiz kadarıyla, sunumdan önce bir kez daha arayın).

## 15. Sosyal girişime dönüşmesi

AFAD, UNICEF, Milli Eğitim gibi kurumlarla afet eğitim kitine (öğretmen laptopu + powerbank + önceden yüklü APK) dönüşebilir. TRT/yerel radyolarla günlük yayın kuşağı, açık kaynak içerik kütüphanesi, gönüllü öğretmenlerin içerik eklemesi. Gelir: kurum lisansı ve kit satışı, öğrenciye ücretsiz.
