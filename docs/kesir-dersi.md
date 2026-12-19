# Kesir dersi gönderme

Bu sürüm API ve ortak motoru kapsar. Öğretmen ve öğrenci ekranları henüz bu çağrılara bağlı değildir.

## Öğretmen

`GET /api/yanki/lesson` derslerin numarasını, başlığını ve kazanımını döndürür.
`POST /api/yanki/lesson` için örnek JSON

```json
{"channel":7,"seq":1,"lessonNo":12,"questionCount":5,"seed":42}
```

Kanal ve sıra numarası 0–255, soru sayısı 1–20, tohum 0–65535 aralığında tam sayıdır. Desteklenmeyen ders veya geçersiz parametre HTTP 400 döndürür. Başarılı yanıttaki `raw` değeri mevcut ses katmanında `sendPacket(raw)` veya `packetToWav(raw)` çağrısına verilir. Örnek yanıtın kodu `0001I:Z19WOq` olur. T paketi sırasıyla kütüphane sürümü 1, sınıf 4, ders numarası, soru sayısı ve tohumu taşır.

## Çevrimdışı alıcı

Ses çözücüsünün döndürdüğü metin için `@shared/yanki/seed` içindeki `buildLesson(raw, channel, localFiles)` çağrılır. Bu çağrı cihazda çalışır. Günlük G paketleri mevcut akışta kalır. Başka kanaldan gelen, bozuk veya desteklenmeyen ders paketleri için sonuç `null` olur.

1. `steps[0].content` önce açılacak konudur. Cihazda doğrulanmış yerel PDF yolları `localFiles` dizisinde verilirse eşleşen dosyanın yolu döner. Aksi durumda `kind: "notes"` ile uygulamanın özgün notları gelir. Bunlar orijinal EBA sayfaları olarak gösterilmemelidir.
2. `steps[1].questions` aynı konudaki alıştırmalardır. Okuma tamamlanınca soru akışına aktarılır. Alıcı tekrarlı yayınları tek ders olarak işlemeli ve günlük plan kaydını korumalıdır.

## PDF kaynaklarını önceden hazırlama

Orijinal PDF'ler Git deposuna dahil değildir. İnternete bağlı hazırlama bilgisayarında Node 24 ile boş bir hedef dizin kullanın.

```sh
node shared/yanki/prepare-lessons.mjs ../ders-paketi
```

EBA'ya ulaşılamıyorsa önceden edinilen PDF'lerin bulunduğu dizini ikinci argüman olarak verin. Komut dosya başı ve sonunu kontrol eder, mevcut dosyaları ezmez. İçerik ve yayın izni kontrolünden sonra aşağıdaki dosyalar uygulamanın yerel varlıklarına eklenebilir. Telefon `source` adresine bağlanmaz.

| Ders | Kazanım | Yerel dosya |
| --- | --- | --- |
| 12 · Kesir çeşitleri | M.4.1.6.1 | `lessons/eba-074.pdf` |
| 16 · Birim kesirler | M.4.1.6.2 | `lessons/eba-078.pdf` |
