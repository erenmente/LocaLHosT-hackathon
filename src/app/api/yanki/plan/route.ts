import { NextResponse } from "next/server";
import { ask } from "@/lib/ai";
import { applyTextOverrides, checkPlan, describePlan, keywordPlan, sanitizePlan } from "@/lib/yanki-plan";

// Aynı cümle her zaman aynı planı versin: başarılı yapay zekâ cevapları bellekte tutulur
const cache = new Map<string, { params: ReturnType<typeof sanitizePlan>["params"]; aciklama: string }>();
const cacheKey = (text: string) => text.toLocaleLowerCase("tr").replace(/\s+/g, " ").trim();

export const maxDuration = 60;

/**
 * POST /api/yanki/plan
 * { text } (öğretmenin cümlesi) ->
 * 200 { ok: true, source: "ai" | "kural", params: { sinif, zorluk, mat, turkce, fen, odak }, aciklama, warning? }
 * 400 { ok: false, error }
 * Model yalnızca sayı önerir; çıktı her zaman temizlenir ve validateParams ile kontrol edilir.
 * Ollama çalışmazsa kural tabanlı yedek devreye girer (source: "kural").
 */

const SYSTEM = `Sen bir planlama yardımcısısın. Öğretmen, afet sonrası evde çalışan öğrenciler için günlük ders planını tek cümleyle anlatır.
Görevin bu cümleyi sayılara çevirmek. Soru metni YAZMA. Sadece aşağıdaki alanları içeren tek bir JSON nesnesi döndür:
{"sinif": tam sayı 1-8 (belirtilmezse 4), "zorluk": 1 kolay | 2 orta | 3 zor, "mat": matematik soru sayısı 0-20, "turkce": Türkçe soru sayısı 0-20, "fen": fen soru sayısı 0-20, "odak": 0 yok | 1 toplama | 2 çıkarma | 3 çarpma | 4 bölme, "aciklama": planı anlatan kısa tek Türkçe cümle}
Kurallar: Toplam soru sayısı verilirse derslere dağıt, bir konu öne çıkıyorsa matematiğe daha çok soru ver. Öğrenciler bir konuda zorlanıyorsa zorluğu 1 seç. En az bir soru olmalı. JSON dışında hiçbir şey yazma.

Örnek 1
Öğretmen: "Yarın 4. sınıf, çarpmada zorlanıyorlar, 20 soru"
Cevap: {"sinif":4,"zorluk":1,"mat":12,"turkce":4,"fen":4,"odak":3,"aciklama":"Çarpmada zorlanan öğrenciler için kolay düzeyde, matematik ağırlıklı 20 soru."}

Örnek 2
Öğretmen: "Bugün sadece Türkçe ve fen olsun, 10'ar soru, biraz zor"
Cevap: {"sinif":4,"zorluk":3,"mat":0,"turkce":10,"fen":10,"odak":0,"aciklama":"Matematiğe ara verilen günde zor düzeyde 10 Türkçe ve 10 fen sorusu."}`;

export async function POST(request: Request) {
  let text = "";
  try {
    const body = (await request.json()) as { text?: unknown };
    text = typeof body.text === "string" ? body.text.trim() : "";
  } catch {
    return NextResponse.json({ ok: false, error: "Geçersiz JSON." }, { status: 400 });
  }
  if (!text) return NextResponse.json({ ok: false, error: "Plan cümlesi (text) boş olamaz." }, { status: 400 });
  if (text.length > 500) return NextResponse.json({ ok: false, error: "Cümle çok uzun (en fazla 500 karakter)." }, { status: 400 });

  const key = cacheKey(text);
  const cached = cache.get(key);
  if (cached) return NextResponse.json({ ok: true, source: "ai", ...cached });

  let warning: string | undefined;
  try {
    const result = await ask({ prompt: `Öğretmen: "${text}"\nCevap:`, system: SYSTEM, json: true, maxTokens: 300 });
    if (result.json === undefined) throw new Error("Model geçerli JSON döndürmedi.");
    const plan = sanitizePlan(result.json);
    // Cümlede açıkça yazanlar modelin tahmininden önce gelir:
    // sınıf yalnızca "4. sınıf" / "sınıf 4" kalıbından, ders sayıları "8 matematik" gibi ifadelerden
    const fixed = applyTextOverrides(plan.params, text);
    if (JSON.stringify(fixed) !== JSON.stringify(plan.params)) plan.aciklama = describePlan(fixed);
    plan.params = fixed;
    const invalid = checkPlan(plan.params);
    if (invalid) throw new Error(invalid);
    cache.set(key, { params: plan.params, aciklama: plan.aciklama });
    if (cache.size > 100) cache.delete(cache.keys().next().value!);
    return NextResponse.json({ ok: true, source: "ai", params: plan.params, aciklama: plan.aciklama });
  } catch (error) {
    warning = error instanceof Error ? error.message : "Yapay zekâ cevap vermedi.";
    console.warn("[yanki/plan] yapay zekâ başarısız, kural yedeği kullanılıyor:", warning);
  }

  const plan = keywordPlan(text);
  const invalid = checkPlan(plan.params);
  if (invalid) return NextResponse.json({ ok: false, error: invalid }, { status: 400 });
  return NextResponse.json({ ok: true, source: "kural", params: plan.params, aciklama: plan.aciklama, warning });
}
