# YANKI SEED — Okula gidemeyen çocuklar için çevrimdışı eğitim

> Ekibin ikinci proje önerisi, olduğu gibi saklanır. **Ana hikâye bu** (19 Ara kararı). Hackathonda yapılacak kısım `01-plan.md`'de. Burada geçen 5 ders, 1–2. sınıf etkinlikleri, radyo yayını gibi kısımların çoğu hackathon kapsamı dışında.

**Proje önerisi · Eğitimde fırsat eşitliği hackathonu**

> Bir çocuk okula gidemediğinde öğretmeni küçük bir ses sinyaliyle o günkü dersini yönlendirebilir mi?

YANKI SEED, düzenli okula gidemeyen ve internete erişimi sınırlı 1–8. sınıf öğrencilerine yöneliktir. Öğretmen günlük planı kısa bir ses sinyaliyle iletir. Telefon, önceden yüklenen materyallerden dersleri oluşturur, cevapları kontrol eder ve öğrenci zorlandığında ek alıştırma sunar. İlk prototip 4. sınıfa odaklanır.

## 1. Bir günlük ders nasıl oluşur?

Öğretmen sınıfı, kazanımları ve soru sayısını seçer. Yerel yapay zekâ bir plan önerir. Öğretmenin onayladığı plan, ortak kütüphanedeki bir plan numarası ve soru üretimini yönlendiren bir sayı ile temsil edilir. Bu sayıya **üretim tohumu (seed)** denir.

Örnek komutun okunabilir biçimi

```json
{ "library_version": 1, "plan_id": 4, "grade": 4, "day": 12, "difficulty": 2, "seed": 84921, "count": 30 }
```

Uygulama aktarım için alanları ikili biçimde kodlar. Aynı kütüphane, algoritma sürümü ve parametrelerle aynı soru dizisi yeniden üretilebilir. Kişisel alıştırmalarda öğrencinin geçmişi hangi soruların seçileceğini etkiler. Ortak değerlendirmede soru dizisi sabit tutulur.

Örnek günlük plan 10 matematik, 5 Türkçe, 5 fen bilimleri, 5 sosyal bilgiler ve 5 İngilizce sorusu içerir. Çocuk etkinlikleri kısa oturumlarda tamamlayabilir.

**Temel sınır** — Tohum, telefonda bulunmayan yeni bir metni veya görseli taşımaz. Uygulama, onaylı şablonlar, metinler, sesler ve görseller ilk kullanımdan önce kurulmalıdır. Birkaç saniyelik aktarım bir prototip hedefidir. Gerçek süre ses sistemi ve ortama göre ölçülecektir.

## 2. Derslere göre üretim ve kontrol

| Ders | Örnek etkinlik | Doğrulama |
|---|---|---|
| Matematik | Ayşe'nin 12 elması var. 8 elma daha alırsa kaç elması olur? | İşlem motoru 12 + 8 = 20 sonucunu hesaplar. |
| Türkçe | "Ece kitabını okudu." cümlesindeki fiili bul. | Onaylı cümlede "okudu" sözcüğü fiil olarak etiketlidir. |
| Fen bilimleri | Dünya'nın doğal uydusu hangisidir? | Doğrulanmış bilgi tabanında Dünya ile Ay arasındaki ilişki kullanılır. |
| Sosyal bilgiler | Ankara, İzmir ve Antalya'yı coğrafi bölgeleriyle eşleştir. | Sırasıyla İç Anadolu, Ege ve Akdeniz ilişkileri kontrol edilir. |
| İngilizce | "Apple" sesini dinle ve doğru görseli seç. | Ses kaydı ve elma görseli aynı kavram kimliğine bağlıdır. |

Türkçede kelime türü cümledeki kullanıma göre değerlendirilir. Okuduğunu anlama için onaylı metin, soru, cevap ve cevabı destekleyen bölüm birlikte saklanır. Fen bilimlerinde şekil eşleştirme, sosyal bilgilerde olay sıralama, İngilizcede boşluk doldurma da kullanılabilir.

### İlk okuma döneminde

1. ve 2. sınıfta sesli yönergeler, tekrar dinleme düğmesi, harf ve hece birleştirme, nesne sayma, resimli hikâye tamamlama ve dokunarak cevap verme önceliklidir. Çocuk uygulamayı yetişkin yardımı olmadan deneyebilmelidir. Bu hedef kullanıcı testleriyle değerlendirilir.

## 3. Sorunun ve öğrenci cevabının doğruluğu

### Katman 1 — İçerik onayı

Öğretmen veya alan uzmanı her şablonu, bilgi kaynağını, kazanımı, cevabı ve açıklamayı kontrol eder. İçerikler sürümlenir. İncelenmemiş yapay zekâ çıktıları doğrudan öğrenciye sunulmaz.

### Katman 2 — Üretim kuralları

Şablon hangi değerlerin değişebileceğini tanımlar. Örneğin negatif sonuçların kapsam dışı olduğu bir çıkarma etkinliğinde ilk sayı ikinciden küçük olamaz. Çeldiriciler birbirinden farklı ve soruyla ilişkili olmalıdır.

### Katman 3 — Yayın öncesi ve cihaz içi denetim

1. Kütüphane sürümünü, sınıfı ve parametre aralıklarını kontrol et.
2. Doğru cevabı hesapla veya onaylı kayıttan getir.
3. Tek seçimli soruda doğru cevabın seçenekler arasında tam bir kez bulunduğunu doğrula.
4. Gerekli metin, görsel ve ses dosyalarının mevcut olduğunu kontrol et.
5. Hata varsa yeniden üret. Deneme sınırı aşılırsa onaylı yedek soruyu aç.

Otomatik testler anlam belirsizliğini her zaman yakalayamaz. Uzman incelemesi ve hatalı soruyu bildirme seçeneği korunur.

### Katman 4 — Öğrenci yanıtı

| Yanıt biçimi | Değerlendirme |
|---|---|
| Sayısal | Hesaplanan değer ve gerekiyorsa birim |
| Çoktan seçmeli veya doğru-yanlış | Onaylı cevap kimliği |
| Eşleştirme veya sıralama | Geçerli ilişkiler ve kabul edilen sıralamalar |
| Boşluk doldurma | Kabul edilen yazımlar ve alternatifler |
| Açık uçlu | Rehberlik amaçlı geri bildirim. Belirsiz yanıt öğretmen incelemesine ayrılır ve otomatik yanlış sayılmaz. |

## 4. Öğrenciye ulaşım

Öğretmen uzaktaysa yayını eve taşıyacak bir kanal gerekir. Telefonun mikrofonu yakındaki radyodan veya hoparlörden çıkan sinyali dinler.

| Kanal | İşleyiş | Sınanacak nokta |
|---|---|---|
| Eğitim radyosu | Belirli saatlerde sınıfa özel komut yayınlanır. | Gerçek FM yayınında sinyalin korunması |
| Yerel anons | Geçici yerleşim merkezindeki hoparlör kısa komut yayınlar. | Gürültü, yankı ve mesafe |
| Ses kaydı | Haftalık kayıt USB, hafıza kartı veya görevli aracılığıyla ulaştırılır. | Sıkıştırma ve tekrar oynatma sonrası başarılı alım |
| Çevrimdışı takvim | Yayın kaçırılırsa cihaz son plana ve ilerlemeye göre etkinlik seçer. | Yeni yayın geldiğinde tamamlanan çalışmaların korunması |

Örnek radyo çizelgesinde 1. sınıf 09.00'da başlar. Beşer dakika arayla 8. sınıfa 09.35'te sıra gelir. Bu saatler örnektir. İlk demoda ses kaydı ve hoparlör kullanılacaktır. Gerçek radyo kapsaması henüz doğrulanmamıştır.

## 5. Yapay zekâ ve kişisel rehberlik

Öğretmen tarafındaki yerel dil modeli plan ve açıklama önerir. Öğrenci cihazı kazanımlar arasındaki ilişkileri ve cevap geçmişini kullanarak alıştırma seçer. İlk sürümde bu seçim açık kurallarla yapılabilir.

Örnek bir öğrencinin toplama başarısı %95, çıkarma %85, çarpma %40 ve bölme %20 olsun. Uygulama çarpma bilgisini kısa bir etkinlikle yeniden kontrol eder. Gerekirse çarpma tekrarı önerir. Aynı yayını alan başka bir öğrenci bölme problemlerine geçebilir. Bu oranlar örnek veridir.

### Yanlışın nedenini araştırma

Çocuk 35 + 27 sorusuna 52 cevabını verirse eldeyi unutmuş olabilir. Tek yanıttan kesin sonuç çıkarılmaz.

> 5 ile 7'yi topladığında 12 ediyor. 12 birlik kaç onluk ve kaç birlik eder?

Uygulama benzer bir örnek verir. Çocuk doğru yöntemi kullandığında ilk soruya döner. Türkçe ve fen bilimlerinde de yanlış seçenekler, öğretmenin tanımladığı açıklayıcı ipuçlarına bağlanabilir.

## 6. Öğretmene geri bildirim

İlerleme cihazda saklanır. Öğrenci bir eğitim görevlisine ulaştığında tamamlanan etkinlikler ve tekrar gereken kazanımlar kısa bir özetle aktarılabilir. Radyo tek yönlüdür. Merkeze otomatik cevap göndermez.

Çocuğun adı ve bireysel sonuçları açık ses yayınına eklenmez. Bireysel kayıtlar yalnızca yetkili alıcıya güvenli aktarım sağlandığında paylaşılır. İlk demoda kurgusal profiller kullanılır.

## 7. Sistem mimarisi

```mermaid
flowchart TD
    A["Öğretmen ve yerel yapay zekâ"] --> B["Onaylı plan ve üretim tohumu"]
    B --> C["Ses yayını veya kayıt"]
    C --> D["Telefon ve paket kontrolü"]
    D --> E["Yerel eğitim kütüphanesi"]
    T["Yayın kaçırılırsa çevrimdışı takvim"] --> E
    E --> F["Soru üretimi ve doğrulama"]
    F --> G["Ders ve etkinlik"]
    G --> H["Cevap kontrolü ve ipucu"]
    H --> I["Kişisel ilerleme"]
    I --> E
```

| Modül | Sorumluluk |
|---|---|
| YANKI SEED | Ortak kütüphaneden soru ve etkinlik oluşturma |
| YANKI WAVE | Komutu sesle iletme ve alıcıda doğrulama |
| YANKI CHECK | Soru geçerliliği ve cevap kontrolü |
| YANKI GUIDE | Kişisel tekrar, ipucu ve ders planı |

## 8. Hackathon prototipi ve canlı gösterim

İlk hedef 4. sınıfta beş ders için ders başına 5–10 onaylı şablondur. Süre kısıtlıysa her ders için bir güvenilir etkinlikle başlanır.

1. Farklı öğrenme geçmişleri bulunan iki telefonu uçak moduna alın. Wi-Fi ve Bluetooth bağlantılarını kapatın.
2. Önceden yüklü kütüphaneyi ve öğretmenin o gün seçtiği planı gösterin.
3. Bilgisayar hoparlöründen kısa bir paket yayınlayın. Alım süresini ölçün.
4. İki telefonda beş dersin açıldığını ve kişisel tekrarların farklılaştığını gösterin.
5. Bir telefonda 35 + 27 sorusuna 52 yazın. İpucunu ve takip sorusunu gösterin.
6. Diğer telefonda yayını kaçırma senaryosunu çalıştırın. Çevrimdışı takvimin dersi sürdürdüğünü gösterin.

**Ölçümler** — Paket boyutu, ilk denemede başarılı alım oranı, etkinliğin açılma süresi, hatalı soru sayısı ve takip sorusundaki başarı ayrı ayrı kaydedilir.

## 9. Jürinin kritik sorusu

**İçerik telefondaysa ses yayını neden gerekli?**

Ses yayını öğretmenin uzaktan günün konusunu, soru dizisini, ortak sınavı ve telafi planını değiştirmesini sağlar. Çocuk yayını kaçırdığında çalışmaya devam eder. Kütüphanede bulunmayan yeni metinler ve büyük görseller için ayrıca içerik güncellemesi gerekir.
