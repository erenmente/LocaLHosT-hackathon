# YANKI çevrimdışı konu anlatımları

Kütüphane sürümü 1, projede kayıtlı 48 dördüncü sınıf konusunu kapsar. 24 matematik, 12 Türkçe ve 12 fen bilimleri metni özgün olarak yazıldı. Bu katalog tüm yıllık müfredatı kapsamaz. Her konu başlık, ders, ünite, kazanım kodu ve sıralı paragraflardan oluşur.

## Öğretmen tarafı

- `GET /api/yanki/topics` başlık ve kazanım listesini verir. `?subject=mat`, `?subject=turkce` veya `?subject=fen` ile filtrelenir.
- `GET /api/yanki/topics?no=12` tek konu metnini önizlemek için kullanılır.
- `POST /api/yanki/topics` gövdesi `{"channel":7,"seq":1,"topicNo":12}` olduğunda `raw` alanı `000000NKRK==` olur. Kanal ve sıra numarası 0–255 arasında tam sayılardır. Geçersiz gönderim 400 döndürür.

Öğretmen uygulaması mevcut `sendPacket(raw)` veya `packetToWav(raw)` çağrısını kullanabilir. Her yeni yayın için sıra numarasını artırır. Aynı yayının tekrarı aynı kodu kullanır.

## Öğrenci tarafı

Yeni D paketinin parametreleri sırasıyla kütüphane sürümü, sınıf ve konu numarasıdır. Alıcı uygulama `shared/yanki/topics` modülünü yerel derlemesine dahil edip ses çözücüsünden aldığı metni aşağıdaki gibi okuyabilir.

```ts
import { readTopic } from "@shared/yanki/topics";

const topic = readTopic(raw, selectedChannel);
// Başarılı sonuçta topic.title ve topic.paragraphs yerel olarak hazırdır.
```

Bozuk paket, farklı kanal, desteklenmeyen sınıf, konu ya da sürüm için sonuç `null` olur. Alıcı internete bağlanmaz. D yayını günlük oturum oluşturmaz, alıştırma başlatmaz ve ilerlemeyi değiştirmez. G ve T paketleri kendi akışlarında devam eder. Mevcut ekranlara D paketini bağlamak ayrı bir adımdır.

## Program kaynakları

- [MEB Matematik, 2018, s. 45–49](https://mufredat.meb.gov.tr/Dosyalar/201813017165445-MATEMAT%C4%B0K%20%C3%96%C4%9ERET%C4%B0M%20PROGRAMI%202018v.pdf#page=47)
- [MEB Türkçe, 2019, 4. sınıf](https://mufredat.meb.gov.tr/Dosyalar/20195716392253-02-T%C3%BCrk%C3%A7e%20%C3%96%C4%9Fretim%20Program%C4%B1%202019.pdf#page=33)
- [MEB Fen Bilimleri, 2018, 4. sınıf](https://mufredat.meb.gov.tr/Dosyalar/201812312311937-FEN%20B%C4%B0L%C4%B0MLER%C4%B0%20%C3%96%C4%9ERET%C4%B0M%20PROGRAMI2018.pdf#page=22)

Konu 41 için eş anlamlı kelimelerin resmî kodu T.4.3.8 kullanılır. İleride soru eşleştirmesi yapılırken eski bankadaki T.4.3.6 kaydı ayrıca ele alınmalıdır.
