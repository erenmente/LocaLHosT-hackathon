/**
 * YANKI günlük plan önerisi: model çıktısını temizleme + yapay zekâsız kural yedeği.
 * Saf TypeScript (sunucu/istemci fark etmez), /api/yanki/plan kullanır.
 */
import { validateParams } from "@shared/yanki/protocol";

export type PlanParams = {
  sinif: number;
  zorluk: number;
  mat: number;
  turkce: number;
  fen: number;
  odak: number;
};

/** Aralıklar TEMPLATES.G ile aynı (protocol.ts). */
const RANGES: Record<keyof PlanParams, [number, number]> = {
  sinif: [1, 8],
  zorluk: [1, 3],
  mat: [0, 20],
  turkce: [0, 20],
  fen: [0, 20],
  odak: [0, 4],
};

export const DEFAULT_PLAN: PlanParams = { sinif: 4, zorluk: 2, mat: 10, turkce: 5, fen: 5, odak: 0 };

export const ODAK_LABELS = ["yok", "toplama", "çıkarma", "çarpma", "bölme"] as const;

const lower = (s: string) => s.toLocaleLowerCase("tr");

/** Metindeki işlem adından odak kodu (0 = bulunamadı). Birden çok işlem varsa ilk anılan seçilir. */
function odakFromText(text: string): number {
  const t = lower(text);
  const patterns: [number, RegExp][] = [
    [1, /toplama|toplay|\btopla\b/],
    [2, /çıkar/],
    [3, /çarp/],
    [4, /böl/],
  ];
  let best = 0;
  let bestIndex = Infinity;
  for (const [code, re] of patterns) {
    const i = t.search(re);
    if (i >= 0 && i < bestIndex) [best, bestIndex] = [code, i];
  }
  return best;
}

function toInt(value: unknown): number | null {
  const n = typeof value === "string" ? Number(value.replace(",", ".").trim()) : value;
  if (typeof n !== "number" || !Number.isFinite(n)) return null;
  return Math.round(n);
}

const clamp = (n: number, [min, max]: [number, number]) => Math.min(max, Math.max(min, n));

/** Model ne döndürürse döndürsün geçerli bir plana çevirir. */
export function sanitizePlan(raw: unknown): { params: PlanParams; aciklama: string } {
  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const params = { ...DEFAULT_PLAN };
  for (const key of Object.keys(RANGES) as (keyof PlanParams)[]) {
    let n = toInt(obj[key]);
    // Model odağı sayı yerine "çarpma" gibi yazarsa
    if (n === null && key === "odak" && typeof obj[key] === "string") n = odakFromText(obj[key] as string);
    if (n !== null) params[key] = clamp(n, RANGES[key]);
  }
  if (params.mat + params.turkce + params.fen === 0) {
    params.mat = DEFAULT_PLAN.mat;
    params.turkce = DEFAULT_PLAN.turkce;
    params.fen = DEFAULT_PLAN.fen;
  }
  const aciklama = typeof obj.aciklama === "string" && obj.aciklama.trim() ? obj.aciklama.trim().slice(0, 300) : "";
  return { params, aciklama: aciklama || describePlan(params) };
}

/** Plan için kısa Türkçe açıklama. */
export function describePlan(p: PlanParams): string {
  const zorluk = ["kolay", "orta", "zor"][p.zorluk - 1];
  const odak = p.odak ? `, ${ODAK_LABELS[p.odak]} ağırlıklı` : "";
  return `${p.sinif}. sınıf, ${zorluk} düzey${odak}: ${p.mat} matematik, ${p.turkce} Türkçe, ${p.fen} fen sorusu.`;
}

const SUBJECTS = [
  { key: "mat", re: "matematik|mat" },
  { key: "turkce", re: "türkçe|turkce" },
  { key: "fen", re: "fen" },
] as const;

/**
 * Sınıfı yalnızca açık kalıptan okur: "4. sınıf", "4.sınıf", "sınıf 4".
 * "6 matematik" gibi sayılar sınıf sayılmaz. Bulamazsa null.
 */
export function gradeFromText(text: string): number | null {
  const t = lower(text);
  const m = t.match(/(?<!\d)([1-8])\s*\.\s*sınıf/) ?? t.match(/sınıf\s*:?\s*([1-8])(?!\d)/);
  return m ? Number(m[1]) : null;
}

/** Ders bazında açık sayılar: "8 matematik", "türkçe 5" */
export function explicitCounts(text: string): Partial<Record<"mat" | "turkce" | "fen", number>> {
  const t = lower(text);
  const explicit: Partial<Record<"mat" | "turkce" | "fen", number>> = {};
  for (const { key, re } of SUBJECTS) {
    const m =
      t.match(new RegExp(`(\\d+)\\s*(?:tane\\s*)?(?:${re})(?![a-zçğıöşü])`)) ??
      t.match(new RegExp(`(?:${re})(?![a-zçğıöşü])\\s*[:=]?\\s*(\\d+)`));
    if (m) explicit[key] = clamp(Number(m[1]), [0, 20]);
  }
  return explicit;
}

/**
 * Cümlede açıkça yazanları plana uygular (yapay zekâ tahmininden önce gelir):
 * sınıf kalıbı yoksa 4, açık ders sayıları aynen; toplam soru verilmeden yalnızca
 * ders sayıları yazıldıysa anılmayan dersler 0.
 */
export function applyTextOverrides(p: PlanParams, text: string): PlanParams {
  const counts = explicitCounts(text);
  const out = { ...p, sinif: gradeFromText(text) ?? DEFAULT_PLAN.sinif, ...counts };
  const hasTotal = /(\d+)\s*(?:tane\s*)?soru/.test(lower(text));
  if (!hasTotal && Object.keys(counts).length)
    for (const k of ["mat", "turkce", "fen"] as const) if (counts[k] === undefined) out[k] = 0;
  if (out.odak && out.mat === 0) out.odak = 0;
  return out;
}

type SubjectKey = "mat" | "turkce" | "fen";

// Ders adından sonra gelebilecek ekler: "türkçeye", "fene", "matematikten"
const SUFFIX = "(?:'?(?:ye|ya|e|a|y[ıiuü]|[ıiuü]|den|dan|ten|tan))?";
const WORD_END = "(?![a-zçğıöşü])";

/**
 * Cümlede öne çıkarılan ve azaltılan dersler:
 * "Türkçe ağırlıklı", "fene ağırlık ver", "daha çok matematik", "Türkçe de az olsun".
 */
export function subjectEmphasis(text: string): { more: SubjectKey[]; less: SubjectKey[] } {
  const t = lower(text);
  const more: SubjectKey[] = [];
  const less: SubjectKey[] = [];
  for (const { key, re } of SUBJECTS) {
    const subj = `(?:${re})${SUFFIX}${WORD_END}`;
    const after = (words: string) =>
      new RegExp(`${subj}\\s*(?:dersi\\s*|de\\s+|da\\s+|sorusu\\s*|soruları\\s*)?(?:${words})`).test(t);
    const before = (words: string) => new RegExp(`(?:${words})\\s+${subj}`).test(t);
    if (
      after("ağırlık|odaklı|yoğun|öncelik|(?:daha\\s+)?(?:çok|fazla|bol)" + WORD_END) ||
      before("daha\\s+çok|daha\\s+fazla|çoğunlukla|ağırlıklı\\s+olarak|bolca|özellikle")
    )
      more.push(key);
    else if (after(`(?:daha\\s+)?az${WORD_END}|azalt`) || before("daha\\s+az|az\\s+miktarda")) less.push(key);
  }
  return { more, less };
}

/** Yapay zekâ olmadan cümleden plan çıkarır (Ollama çalışmazsa yedek). */
export function keywordPlan(text: string): { params: PlanParams; aciklama: string } {
  const t = lower(text);
  const p = { ...DEFAULT_PLAN };

  p.sinif = gradeFromText(t) ?? DEFAULT_PLAN.sinif;

  p.odak = odakFromText(t);

  // Zorluk: açık kelime öncelikli; "zorlanıyorlar" kolaylaştırma isteği sayılır
  if (/kolay|basit|temel/.test(t)) p.zorluk = 1;
  else if (/(^|[^a-zçğıöşü])(zor|ileri|zorlaştır)/.test(t) && !/zorlan/.test(t)) p.zorluk = 3;
  else if (/orta/.test(t)) p.zorluk = 2;
  else if (/zorlan|anlam(ı|a)yor|yapam(ı|a)yor/.test(t)) p.zorluk = 1;

  // Ders bazında açık sayılar: "8 matematik", "türkçe 5"
  const explicit = explicitCounts(t);

  // Sadece bir ders anıldıysa ("sadece matematik") diğerleri 0
  const only = /sadece|yalnızca|yalnız/.test(t);
  const mentioned = SUBJECTS.filter(({ re }) => new RegExp(`(?:${re})(?![a-zçğıöşü])`).test(t)).map((s) => s.key);
  const totalMatch = t.match(/(\d+)\s*(?:tane\s*)?soru/);
  // "6 matematik ve 3 fen" gibi yalnızca ders sayıları verildiyse anılmayan dersler 0
  const onlyExplicit = !totalMatch && Object.keys(explicit).length > 0;
  const active: ("mat" | "turkce" | "fen")[] =
    only && mentioned.length
      ? [...mentioned]
      : onlyExplicit
        ? (Object.keys(explicit) as ("mat" | "turkce" | "fen")[])
        : ["mat", "turkce", "fen"];

  const explicitSum = Object.values(explicit).reduce((a, b) => a + b, 0);
  // "Türkçe ağırlıklı", "fen az olsun" gibi vurgular (açık sayı verilen derslere dokunmaz)
  const emphasis = subjectEmphasis(t);
  const weightOf = (k: SubjectKey) => {
    if (emphasis.more.includes(k)) return 3;
    if (emphasis.less.includes(k)) return 0.5;
    // Başka bir ders öne çıkarıldıysa matematik de diğerleri gibi 1 pay alır
    if (k === "mat" && !emphasis.more.length) return p.odak ? 3 : 2;
    return 1;
  };
  const free = active.filter((k) => explicit[k] === undefined);

  if (totalMatch) {
    // Toplam verildi: açık sayılardan kalanı 2:1:1 (odak varsa 3:1:1) oranında dağıt
    let rest = Math.max(0, Math.min(Number(totalMatch[1]), 60) - explicitSum);
    const weights = free.map(weightOf);
    const weightSum = weights.reduce((a, b) => a + b, 0);
    const shares = free.map((k, i) => ({ k, n: weightSum ? Math.floor((rest * weights[i]) / weightSum) : 0 }));
    rest -= shares.reduce((a, s) => a + s.n, 0);
    for (let i = 0; rest > 0 && shares.length; i = (i + 1) % shares.length, rest--) shares[i].n++;
    p.mat = p.turkce = p.fen = 0;
    for (const s of shares) p[s.k] = clamp(s.n, [0, 20]);
  } else {
    // Toplam yok: anılmayan dersler varsayılanda kalır, "sadece" varsa sıfırlanır
    for (const k of ["mat", "turkce", "fen"] as const) if (!active.includes(k)) p[k] = 0;
    // Vurgu: öne çıkan ders 10, diğerleri en fazla 5; azaltılan ders 2
    if (emphasis.more.length)
      for (const k of free) p[k] = emphasis.more.includes(k) ? 10 : Math.min(p[k], 5);
    for (const k of free) if (emphasis.less.includes(k) && p[k] > 0) p[k] = 2;
  }
  for (const [k, n] of Object.entries(explicit)) p[k as "mat" | "turkce" | "fen"] = n;

  // Odak varsa matematik sorusu olmalı
  if (p.odak && p.mat === 0) p.mat = 5;
  if (p.mat + p.turkce + p.fen === 0) Object.assign(p, { mat: 10, turkce: 5, fen: 5 });

  return { params: p, aciklama: describePlan(p) };
}

/**
 * TEMPLATES.G sırasıyla parametre dizisi: kutuphane, sinif, gun, zorluk, mat, turkce, fen, odak, tohum.
 * Önerinin pakete dönüşebileceğini doğrulamak için gün/tohum/kütüphane yer tutucu verilebilir.
 */
export function buildGParams(p: PlanParams, extra: { kutuphane: number; gun: number; tohum: number }): number[] {
  return [extra.kutuphane, p.sinif, extra.gun, p.zorluk, p.mat, p.turkce, p.fen, p.odak, extra.tohum];
}

/** Plan geçerli bir G paketi olur mu? Hata mesajı veya null. */
export function checkPlan(p: PlanParams): string | null {
  return validateParams("G", buildGParams(p, { kutuphane: 1, gun: 1, tohum: 0 }));
}
