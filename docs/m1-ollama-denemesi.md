# M1: Ollama ile Türkçe JSON denemesi

> 19 Aralık, Mali'nin laptopu (RTX 5060, 16 GB RAM), Ollama 0.40.24, `gemma3:4b`, sıcaklık 0.
> Tekrar çalıştırmak için: `node shared/yanki/content/ollama-deneme.mjs`

**Sonuç:** Model bu iş için yeterli, ama sayıları ona bırakmıyoruz. Açıkça söylenenleri kod okuyor, model yalnızca dolaylı anlatımı yorumluyor.

## Ölçümler

| Yöntem | Tam doğru form | Ortanca süre |
|---|---|---|
| Model bütün formu doldurur (`format: "json"`) | 6 / 14 | 1,05 sn |
| Model şemayla doldurur, boş alanları kod tamamlar | 8 / 14 | 0,89 sn |
| **Seçilen:** açık bilgileri kod okur, gerisini model | 24 / 26 | 0,37 sn |
| **Seçilen**, kurallar yazılırken hiç görülmemiş cümleler | **10 / 12** | 0,38 sn |

- Asıl ölçü son satır. 26 cümlelik satırda kurallar o cümlelere bakılarak düzeltildi.
- Bozuk JSON hiç gelmedi.
- Model bellekte değilken ilk istek 35 sn sürdü. Kurulumdan sonraki ilk istek yaklaşık 4 dakikaydı. **Sunumdan önce modeli ısıtın.**

## Bilinen hatalar

- Dolaylı zorluk kaçabiliyor: "çıtayı yükseltelim" ve "moralleri bozuk" cümlelerinde zorluk orta kaldı.
- İşlem söylenmediği hâlde bazen odak "toplama" seçiliyor. Öğretmen önizlemede düzeltebilmeli.

## Öğretmen panelinde kullanım (E2)

```ts
import { PLAN_SCHEMA, PLAN_SYSTEM, toPlanForm } from "@shared/yanki/content/plan-istemi";

let model: unknown = null;
try {
  const res = await fetch(`${process.env.OLLAMA_URL}/api/chat`, {
    method: "POST",
    body: JSON.stringify({
      model: process.env.OLLAMA_MODEL,
      stream: false,
      format: PLAN_SCHEMA,
      keep_alive: "30m",
      options: { temperature: 0, num_predict: 60 },
      messages: [{ role: "system", content: PLAN_SYSTEM }, { role: "user", content: cumle }],
    }),
  });
  if (res.ok) model = JSON.parse((await res.json()).message.content);
} catch {
  // Ollama kapalı: form yine dolar, yalnızca dolaylı anlatım yorumlanmaz
}
const form = toPlanForm(cumle, model); // { sinif, zorluk, mat, turkce, fen, odak, aciklama }
```

Kurallar: toplam soru sayısı 2:1:1 oranıyla dağıtılır (matematik, Türkçe, fen). Öğretmen ders ders sayı verirse adı geçmeyen ders 0 olur. Ders başına en çok 20 soru. Hiçbir şey söylenmezse 4. sınıf, orta, 10/5/5.
