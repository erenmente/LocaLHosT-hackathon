# YANKI AI — Mimari

## 1. Cihazlar ve nerede ne çalışıyor

```mermaid
flowchart LR
    subgraph L["Öğretmen laptopu (internet yok)"]
        O["Ollama<br/>localhost:11434"]
        N["Next.js (npm start)<br/>localhost:3000/ogretmen"]
        H(("Hoparlör"))
        K(("Kamera"))
        N <--> O
        N --> H
        K --> N
    end
    subgraph T["Öğrenci telefonları (uçak modu)"]
        P["PWA /dinle<br/>önbellekten açılır"]
        M(("Mikrofon"))
        M --> P
    end
    H -- "ses paketi ~2 sn" --> M
    P -- "ekranda cevap QR'ı / basılı kart" --> K
```

- **Öğretmen tarafı** laptopta yerel çalışır: `npm run build && npm start`, tarayıcıda `http://localhost:3000/ogretmen`. `localhost` güvenli sayıldığı için mikrofon/kamera izinleri sorunsuz.
- **Öğrenci tarafı** Vercel'deki `https://...vercel.app/dinle` adresinden **internet varken bir kez** açılır, service worker sayfayı ve JS dosyalarını önbelleğe alır. Sonra uçak modunda da açılır. Mikrofon için HTTPS şart, bu yüzden Vercel gerekli (ücretsiz plan yeter).
- **Supabase MVP'de yok.** Demo laptopunda `.env.local` içindeki Supabase satırları boş bırakılır, uygulama demo modunda açılır (girişsiz). İnternetsiz ortamda giriş zaten çalışmaz.

## 2. Akış

```mermaid
sequenceDiagram
    participant Ö as Öğretmen
    participant S as Öğretmen sayfası
    participant AI as Ollama (yerel)
    participant Tel as Öğrenci telefonu
    Ö->>S: "5. sınıf, 8 dilimli pizzanın 3'ü, 5 soru"
    S->>AI: /api/yanki/plan (istek + şablon kataloğu)
    AI-->>S: {"template":"K","params":[8,3,5,42],"aciklama":"..."}
    S->>S: Doğrula (aralıklar, pay<payda). Hatalıysa kural tabanlı yedek
    S->>Ö: Önizleme (aynı pizza bileşeni)
    Ö->>S: Yayınla
    S->>Tel: ggwave ses paketi "Y1|7|1|K|8,3,5,42|6E" (3 kez)
    Tel->>Tel: Çöz, sağlama ve sürüm kontrolü, aynı paketi yok say
    Tel->>Tel: Etkinliği yerelde üret (tohum 42 → aynı sorular)
    Tel-->>S: Cevap QR'ı / basılı QR kart, kamerayla
    S->>AI: /api/yanki/analiz (cevap dağılımı)
    AI-->>S: Olası kavram yanılgısı + takip etkinliği paketi
    Ö->>S: Takibi yayınla
```

## 3. Ses paketi biçimi (v1)

ggwave metin (string) taşıdığı için paket okunabilir ASCII'dir. Hata ayıklaması kolay, ~20 bayt, ggwave'in hızlı protokolünde yaklaşık 1,5–3 saniye (ölçülecek).

```
Y1|<oturum>|<paket>|<şablon>|<p1,p2,...>|<sağlama>
Y1|7|1|K|8,3,5,42|6E
```

| Alan | Anlam |
|---|---|
| `Y1` | Sihirli önek + biçim sürümü. Başka sürümü olan telefon "uygulamayı güncelle" der |
| oturum | 0–255, öğretmen sayfası açılınca rastgele. Başka sınıfın yayınını ayırır |
| paket | 0–255, her yeni etkinlikte +1. Aynı paket 3 kez yayınlanır, telefon tekrarları yok sayar |
| şablon | Tek harf, aşağıdaki katalog |
| parametreler | Virgülle ayrılmış tam sayılar (negatif olabilir) |
| sağlama | Önceki kısmın CRC-8'i, 2 hane hex. Tutmazsa etkinlik **açılmaz**, "tekrar dinleniyor" yazar |

Kodlama/çözme ve doğrulama `src/lib/yanki/protocol.ts` içinde hazır. Herkes bunu kullanır, kendi ayrıştırıcısını yazmaz.

## 4. Şablon kataloğu

| Kod | Şablon | Parametreler | Sınıf | Öncelik |
|---|---|---|---|---|
| `K` | Kesir pizzası | payda (2–12), pay (0–payda), soru sayısı (1–10), tohum | 3–6 | P0 |
| `A` | Dört işlem alıştırması | işlem (1 + / 2 − / 3 × / 4 ÷), sınıf (1–8), zorluk (1–3), soru sayısı, tohum | 1–8 | P2 |
| `S` | Sayı doğrusu | başlangıç, bitiş, işaretli sayı | 2–7 | P2 |

Aynı şablon + aynı tohum = tüm telefonlarda aynı sorular (`seededRandom` hazır). Bu, "ortak sınav" modudur. Alıştırma modunda telefon yanlış cevaptan sonra tohumu kendi değiştirip daha kolay soru üretir.

Yeni şablon eklemek: katalogda harf ve aralıkları tanımla (`protocol.ts` içindeki `TEMPLATES`), `src/lib/yanki/activities/` altında üretici yaz, `src/components/yanki/activity/` altında çizici yaz.

## 5. Yapay zekânın yeri

Model **sadece öneri verir**, paketi hiçbir zaman doğrudan üretmez. Çıktısı JSON'dur ve `validatePlan()` ile katalog aralıklarına göre kontrol edilir. Geçersizse kural tabanlı yedek devreye girer, öğretmen her zaman önizlemeyi görür.

| Uç nokta | Girdi | Model çıktısı (JSON) |
|---|---|---|
| `POST /api/yanki/plan` | öğretmenin isteği | `{ template, params, title, teacherNote }` |
| `POST /api/yanki/analiz` | etkinlik + cevap dağılımı (ör. `{ "3/8": 9, "3/5": 6, "5/8": 3 }`) | `{ misconception, explanation, followUp: { template, params } }` |

Ollama çağrısı (ek paket gerekmez):

```ts
const res = await fetch("http://localhost:11434/api/chat", {
  method: "POST",
  body: JSON.stringify({ model: process.env.OLLAMA_MODEL, messages, format: "json", stream: false }),
});
const { message } = await res.json(); // message.content JSON metni
```

`src/lib/ai.ts` içine `LLM_PROVIDER=ollama|anthropic` anahtarı eklenecek. Varsayılan `ollama`. Böylece ileride API kredisi olursa tek satırla Claude'a geçilir.

**Model seçimi:** 20.00'ye kadar Ollama'da iki küçük çok dilli model (ör. `gemma3:4b`, `qwen2.5:3b`) aynı üç Türkçe istekle denenir, JSON'u en tutarlı veren seçilir. Model adı `.env.local` içinde `OLLAMA_MODEL`.

## 6. Cevap toplama

- Telefonlu öğrenci: cevabını seçince ekranda QR belirir, içinde `C|<oturum>|<paket>|<öğrenci no>|<cevap>`.
- Telefonsuz öğrenci: basılı kart. Her öğrenciye A/B/C/D yazan 4 küçük QR (aynı biçim, paket alanı `*`). Demo için 4–8 kart yazdırılır.
- Öğretmen sayfası kamerayı açar, `jsqr` ile kareleri tarar, aynı öğrencinin son cevabını tutar, dağılımı çubuk grafikle gösterir.

## 7. Çevrimdışı önbellek

`public/sw.js` şu an sadece `/offline` sayfasını önbelleğe alıyor. Yapılacak (Kişi A):
- `PRECACHE` listesine `/dinle` eklenir.
- Sayfa isteklerinde: önce ağ, olmazsa **aynı adresin önbellekteki kopyası**, o da yoksa `/offline`.
- `CACHE` sürümü her deploy'da artırılır (`app-v2`, ...).
- `/dinle` giriş istemez (`roles.ts` panellerine dahil değil), bu yüzden `proxy.ts` yönlendirmez.

## 8. Klasör yapısı (hedef)

```
src/
  app/
    dinle/page.tsx                 # B: öğrenci dinleme + etkinlik (girişsiz)
    ogretmen/page.tsx              # Eren: istek → önizleme → yayın → toplama
    api/yanki/plan/route.ts        # Eren
    api/yanki/analiz/route.ts      # Eren
  lib/yanki/
    protocol.ts                    # ORTAK, hazır: paket biçimi, katalog, doğrulama, tohumlu rastgele
    audio.ts                       # A: ggwave gönder/dinle
    qr.ts                          # A: kamera + jsqr
    activities/kesir.ts            # B: soru üretici
  components/yanki/
    listener.tsx                   # A: <Listener onPacket={...} />
    qr-scanner.tsx                 # A
    activity/pizza.tsx             # B: SVG pizza (öğretmen önizlemesinde de kullanılır)
```

## 9. Eklenecek paketler

| Paket | Kim | Neden |
|---|---|---|
| `ggwave` | A | Ses ile veri gönderme/alma (WASM). Yalnızca tarayıcıda, `await import("ggwave")` |
| `jsqr` | A | Kameradan QR okuma |
| `qrcode` (veya benzeri) | B | Ekranda cevap QR'ı çizmek |

Başka paket eklemeden önce gruba yazın.
