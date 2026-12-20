# YANKI AI — Mimari

## 1. Parçalar ve nerede çalıştıkları

```mermaid
flowchart LR
    subgraph L["Öğretmen laptopu (internet yok)"]
        O["Ollama<br/>localhost:11434"]
        N["Öğretmen paneli<br/>Next.js, localhost:3000/ogretmen"]
        H(("Hoparlör"))
        W[".wav kaydı"]
        N <--> O
        N --> H
        N --> W
    end
    subgraph T["Öğrenci telefonu (uçak modu)"]
        A["YANKI APK<br/>Capacitor + React"]
        K["Kütüphane<br/>sorular, ipuçları"]
        S["İlerleme<br/>localStorage"]
        M(("Mikrofon"))
        M --> A
        K --> A
        A <--> S
    end
    H -- "ses paketi ~3 sn" --> M
    W -. "kayıt başka telefondan / radyodan çalınır" .-> M
```

| Parça | Ne | Nerede |
|---|---|---|
| Öğretmen paneli | Next.js (bu repo, `src/`) | Laptopta `npm run build && npm start`, tarayıcıda `http://localhost:3000/ogretmen` |
| Yapay zekâ | Ollama + küçük model | Laptopta, `http://localhost:11434` |
| Öğrenci uygulaması | Vite + React + Capacitor → APK | `ogrenci-app/` klasörü, telefona APK olarak kurulur |
| Ortak kod | Ses paketi, ggwave, soru üretimi, içerik | `shared/yanki/`, iki taraf da kullanır |

**Neden iki ayrı uygulama?** Next.js'in sunucu kısmı (API, Ollama çağrısı) APK'nın içine konamaz. Öğrenci uygulaması sunucusuz, tamamen telefonda çalışan bir uygulama olmalı. Ortak kod `shared/` klasöründe olduğu için iki kez yazılmaz.

**Supabase yok.** Demo laptopunda `.env.local` içindeki Supabase satırları boş bırakılır, öğretmen paneli demo modunda (girişsiz) açılır.

## 2. Akış

```mermaid
sequenceDiagram
    participant Ö as Öğretmen
    participant P as Öğretmen paneli
    participant AI as Ollama (yerel)
    participant Tel as Öğrenci APK
    Ö->>P: "Yarın 4. sınıf, çarpmada zorlanıyorlar, 20 soru"
    P->>AI: /api/yanki/plan
    AI-->>P: {sinif:4, zorluk:2, mat:10, turkce:5, fen:5, odak:3}
    P->>P: validateParams ile doğrula, gün ve tohum ekle
    P->>Ö: Önizleme (aynı fonksiyonla üretilen sorular)
    Ö->>P: Yayınla
    P->>Tel: ggwave ses paketi (3 kez) veya .wav kaydı
    Tel->>Tel: decodePacket: kanal, sürüm, CRC kontrolü
    Tel->>Tel: buildDailyPlan(paket, ilerleme) → soru listesi
    Tel->>Tel: Çocuk çözer, checkAnswer + diagnose → ipucu
    Tel->>Tel: İlerleme kaydedilir, zayıf konular sonraki plana eklenir
```

## 3. Ses paketi biçimi (Y2, kısa)

ggwave metin taşıdığı için paket ASCII'dir. **12 karakter**, ggwave hızlı protokolünde tek tekrar ≈1,6 sn (eski 34 karakterlik Y1: ≈2,9 sn; ölçüm `ogrenci-app/tests/wave.test.mjs`). 3 tekrar + aralar ≈5,7 sn.

```
4$({nM5TQq]y      ← kanal 7, paket 1, G, 1,4,12,2,10,5,5,3,8492
```

Aşağıdaki alanların hepsi (kanal, paket, tür, parametreler) tek bir sayıya karışık tabanla paketlenir (her alan yalnızca kendi aralığı kadar yer kaplar), arkasına CRC-8 ve sürüm hanesi eklenir, sayı Z85 alfabesiyle (85 karakter: rakam, harf ve `.-:+=^!/*?&<>()[]{}@%$#`) 12 haneye yazılır. Büyük/küçük harf önemlidir. Kod: `encodePacket` / `decodePacket`.

Eski okunabilir biçim (Y1, ~34 karakter) hâlâ **çözülür** (eski .wav kayıtları, elle giriş): `Y1|7|1|G|1,4,12,2,10,5,5,3,8492|47`. `encodePacketLong` onu üretir. Öğretmen panelinde "Eski uzun biçim" kutusu işaretlenirse yayın bu biçimle yapılır (yedek ve karşılaştırma için). Kısa biçimden önceki kod `paket-34-karakter` git etiketinde durur.

| Alan | Anlam |
|---|---|
| sürüm | Paketin son hanesinde. Farklı sürüm gelirse "uygulamayı güncelle" denir |
| kanal | 0–255, öğretmenin sınıf kodu. Öğrenci ilk açılışta bir kez girer. Başka sınıfın yayını yok sayılır (radyoda farklı sınıflar arka arkaya yayınlanabilir) |
| paket | 0–255, her yeni yayında +1. Aynı paket 3 kez gelir, telefon tekrarları yok sayar |
| tür | `G` günlük plan, `T` telafi (P2) |
| parametreler | Tam sayılar, sıra aşağıda |
| sağlama | CRC-8. Tutmazsa plan **açılmaz**, "tekrar dinleniyor" yazar (tek karakter bozulmasının hepsi yakalanır, testte) |

**`G` günlük plan parametreleri (sırayla):**

| # | Ad | Aralık | Örnek |
|---|---|---|---|
| 1 | kütüphane sürümü | 1–9 | 1 |
| 2 | sınıf | 1–8 | 4 |
| 3 | gün | 1–366 | 12 |
| 4 | zorluk | 1–3 | 2 |
| 5 | matematik soru sayısı | 0–20 | 10 |
| 6 | Türkçe soru sayısı | 0–20 | 5 |
| 7 | fen soru sayısı | 0–20 | 5 |
| 8 | odak | 0 yok, 1 toplama, 2 çıkarma, 3 çarpma, 4 bölme | 3 |
| 9 | tohum | 0–65535 | 8492 |

Kod: `shared/yanki/protocol.ts` (hazır, test edildi). Herkes `encodePacket` / `decodePacket` kullanır, kendi ayrıştırıcısını yazmaz.

### Haftalık program paketi (W)

Tek yayınla 1, 3, 5 ya da 7 günlük program. Y2 ile aynı yöntem (karışık taban, CRC-8, Z85), sürüm hanesi 3 (Y2'de 2), bu yüzden eski çözücü W paketini "farklı sürüm" diye reddeder. Uzunluk: 1 gün 12, 3 gün 15, 5 gün 18, 7 gün 21 karakter (ggwave'de 1,6 / 1,7 / 1,8 / 2,1 sn, tek tekrar).

| Alan | Aralık |
|---|---|
| içerik sürümü | 1–7 (cihaz yalnızca bildiğini açar, şu an 1) |
| kanal | 0–255 |
| yayın no | 0–65535 (kanal + yayın no = programın kimliği) |
| başlangıç günü | 2026-01-01 ile 2037-03-19 arası |
| gün sayısı | 1, 3, 5, 7 |
| tohum | 0–65535 (her gün için ayrı tohum türetilir) |
| her gün: konu no | `shared/yanki/topics` kataloğundaki konu (1–127 aralığında) |
| her gün: soru sayısı | 0 (yalnızca konu anlatımı), 5, 10, 15; konunun kapasitesine göre |

Kod: `shared/yanki/weekly.ts` (`encodeWeekly`, `decodeWeekly`, `decodeBroadcast`), destek tablosu `shared/yanki/seed/weekly-support.ts`, üretim ve cihaz kaydı `shared/yanki/seed/weekly.ts`. Test: `node --test shared/yanki/weekly-test.mjs`.

### Telefondan telefona aktarım (G, T, D, W)

Öğrenci telefonu aldığı **orijinal yayın paketini** aynen tekrar çalar; cevap, profil, seviye ve ilerleme pakete girmez, alıcı programı kendi kaydıyla açar. Tek kart (`ogrenci-app/src/components/ShareCard.tsx`) ve tek ses motoru (`ogrenci-app/src/audio/share.ts`, ortak `encodeToSamples`, 3 tekrar, durdurulabilir) kullanılır. Hangi metnin aktarılacağı: G/T `state/relay.ts → relayPacket` (yalnızca kabul edilip `seenPackets`'e giren paket, takvimden üretilen plan aktarılmaz), D `relayTopicPacket`, W `state/weekly.ts → shareText`. Test: `ogrenci-app/tests/telefon-aktar.test.mjs` (her tür için iki ardışık ses aktarımı). Demo WAV'ları: `docs/demo/haftalik/` (`node --import ./tests/_hooks.mjs scripts/haftalik-demo-wav.mjs <klasör>`).

## 4. Öğrenme motoru (Mali, `shared/yanki/seed/`)

Arayüzden bağımsız, saf TypeScript. Hem APK hem öğretmen önizlemesi kullanır.

```ts
// Önerilen fonksiyonlar (imzalar değişebilir, değişirse gruba yazın)
type Subject = "mat" | "turkce" | "fen";
type Question = {
  id: string;            // ör. "mat-top-35-27"
  subject: Subject;
  skill: string;         // kazanım kodu, ör. "M.4.1.2.1"
  text: string;          // "35 + 27 = ?"
  choices?: string[];    // çoktan seçmeli ise
  answer: string;        // doğru cevap
};
type Diagnosis = { errorType: string; hint: string; stepQuestion?: Question } | null;

buildDailyPlan(packet: Packet, progress: Progress): Question[]   // aynı paket + aynı ilerleme = aynı sorular
checkAnswer(q: Question, given: string): boolean
diagnose(q: Question, given: string): Diagnosis                  // 35+27=52 → "elde", ipucu, ara soru
updateProgress(progress: Progress, q: Question, correct: boolean): Progress
```

- Matematik soruları üreteçle (`seededRandom(tohum + gün)`), cevap kodla hesaplanır.
- Türkçe ve fen soruları `shared/yanki/content/` altındaki JSON soru bankasından tohumla seçilir.
- Kişisel tekrar: başarı oranı düşük kazanımlardan ek soru. Bu kısım ilerlemeye bağlı olduğu için iki telefonda farklı olabilir. Ortak kısım (paketteki soru sayıları) herkeste aynıdır.

**Hata teşhisi örnekleri (P0'da en az ilki):**

| Hata | Nasıl anlaşılır | İpucu |
|---|---|---|
| Eldeyi unutma (toplama) | Verilen cevap = doğru cevap − 10 ve birler toplamı ≥ 10 | "5 ile 7'yi topladığında 12 ediyor. 12 birlik kaç onluk ve kaç birlik eder?" |
| Onluk bozmayı unutma (çıkarma) | Her basamakta büyükten küçük çıkarılmış (42 − 17 = 35) | "2'den 7 çıkmaz. Onlar basamağından 1 onluk alırsan birler kaç olur?" |
| Basamak karıştırma | Cevabın rakamları ters (62 yerine 26) | "Önce birler basamağına bak." |
| Çarpım tablosu | Komşu çarpımın sonucu (7 × 8 yerine 48 = 6 × 8 veya 63 = 7 × 9) | "7 × 8'i 7 × 7'ye bir 7 daha ekleyerek bul." |

## 5. Ses (`shared/yanki/wave.ts`)

- `sendPacket(text)`: ggwave ile ses üretir, hoparlörden çalar. `packetToWav(text)`: aynı sesi `.wav` dosyası olarak verir.
- `listen(onText)`: mikrofonu açar, çözülen her metni bildirir. Dönen fonksiyon dinlemeyi durdurur.
- ggwave yalnızca istemci tarafında yüklenir: `await import("ggwave")`.
- APK'da mikrofon izni için `AndroidManifest.xml` içinde `RECORD_AUDIO` ve `MODIFY_AUDIO_SETTINGS` gerekir. Capacitor, WebView'in mikrofon isteğini bu izinle karşılar. 21.00'de ilk test edilecek şey bu.

## 6. Yapay zekâ (Eren, `src/app/api/yanki/`)

Model **sadece öneri verir**, paketi hiçbir zaman doğrudan üretmez. Çıktısı JSON'dur ve `validateParams()` ile kontrol edilir. Geçersizse form boş kalır, öğretmen elle doldurur.

| Uç nokta | Girdi | Model çıktısı (JSON) |
|---|---|---|
| `POST /api/yanki/plan` | öğretmenin cümlesi | `{ sinif, zorluk, mat, turkce, fen, odak, aciklama }` |
| `POST /api/yanki/ipucu` (P1) | hata türü + örnek soru | `{ ipucu, araSoru }` → öğretmen onaylarsa kütüphaneye |
| `POST /api/yanki/ozet` (P2) | öğrencilerden toplanan ilerleme | `{ zayifKonular, oneri }` |

Ollama çağrısı (ek paket gerekmez):

```ts
const res = await fetch(`${process.env.OLLAMA_URL}/api/chat`, {
  method: "POST",
  body: JSON.stringify({ model: process.env.OLLAMA_MODEL, messages, format: "json", stream: false }),
});
const { message } = await res.json(); // message.content JSON metni
```

`src/lib/ai.ts` içine `LLM_PROVIDER=ollama|anthropic` anahtarı eklenecek, varsayılan `ollama`. Model adı Mali'nin denemesine göre seçilir (`.env.local` içinde `OLLAMA_MODEL`).

## 7. Klasör yapısı (hedef)

```
shared/yanki/
  protocol.ts            # ORTAK, hazır: paket biçimi, doğrulama, tohumlu rastgele
  wave.ts                # Enes: ggwave gönder / dinle / .wav
  seed/                  # Mali: buildDailyPlan, checkAnswer, diagnose, updateProgress
  content/               # Mali: kazanımlar, Türkçe ve fen soru bankası (JSON)
ogrenci-app/             # Enes: Vite + React + Capacitor, APK
  src/
  android/               # Capacitor'ün ürettiği Android projesi
src/                     # Eren: öğretmen paneli (Next.js)
  app/ogretmen/page.tsx
  app/api/yanki/plan/route.ts
  lib/ai.ts
.github/workflows/apk.yml  # APK'yı GitHub'da otomatik derler
```

Next.js tarafında ortak koda `@shared/yanki/protocol` ile erişilir (tsconfig'de tanımlı). `ogrenci-app` kendi `vite.config.ts` içinde aynı takma adı tanımlar.

## 8. Eklenecek paketler

| Paket | Nerede | Neden |
|---|---|---|
| `ggwave` | kök + `ogrenci-app` | Ses ile veri (WASM) |
| `vite`, `react`, `@capacitor/core`, `@capacitor/cli`, `@capacitor/android` | `ogrenci-app` | APK |
| `@capacitor-community/text-to-speech` | `ogrenci-app` | Sesli yönerge (P1) |

Başka paket eklemeden önce gruba yazın.
