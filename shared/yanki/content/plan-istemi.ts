/**
 * Öğretmenin cümlesi → plan formu (görev M1, /api/yanki/plan için).
 * Açıkça söylenenleri (sayılar, "çıkarma", "kolay") kod okur, çünkü gemma3:4b bunları denemede karıştırdı.
 * Model yalnızca dolaylı anlatımı yorumlar ("yedi kere sekizde takılıyorlar" → çarpma). Ölçüm: docs/m1-ollama-denemesi.md
 */

export type PlanForm = {
  sinif: number;
  zorluk: number;
  mat: number;
  turkce: number;
  fen: number;
  odak: number;
  /** Öğretmene gösterilecek özet. Kod yazar, model değil. */
  aciklama: string;
};

/** Ollama /api/chat isteğinde `format` alanına verilir */
export const PLAN_SCHEMA = {
  type: "object",
  properties: {
    odak: { type: "string", enum: ["yok", "toplama", "çıkarma", "çarpma", "bölme"] },
    zorluk: { type: "string", enum: ["belirtilmedi", "kolay", "orta", "zor"] },
  },
  required: ["odak", "zorluk"],
} as const;

export const PLAN_SYSTEM = `Öğretmenin cümlesinden iki bilgiyi çıkarırsın. Yalnızca JSON döndür.
odak: Öğrencilerin zorlandığı ya da öğretmenin çalışmak istediği işlem. Cümlede bir işlem anlatılmıyorsa "yok". Yalnızca "matematik" denmesi işlem değildir.
zorluk: Öğretmenin istediği soru zorluğu. Soruların zorluğundan söz etmiyorsa "belirtilmedi". Öğrencilerin bir konuda zorlanması soru zorluğu değildir.
Örnekler:
"Yarın 3. sınıf, 12 soru, toplamada zorlanıyorlar" → {"odak":"toplama","zorluk":"belirtilmedi"}
"7 fen sorusu, matematik olmasın, zor olsun" → {"odak":"yok","zorluk":"zor"}
"Paylaştırma sorularını yapamıyorlar, hafif bir şeyler olsun" → {"odak":"bölme","zorluk":"kolay"}
"8 matematik sorusu" → {"odak":"yok","zorluk":"belirtilmedi"}`;

const FOCUS = ["yok", "toplama", "çıkarma", "çarpma", "bölme"];
const LEVEL = ["belirtilmedi", "kolay", "orta", "zor"];

/** Açıkça söylenen işlem ve zorluk, FOCUS ve LEVEL sırasıyla (1'den başlar). normalize edilmiş metinde aranır. */
const FOCUS_WORDS = [/\btoplama|\belde(?:li|yi|ler)?\b/, /\bcikar(?:ma|t)|\bonluk boz/, /\bcarp(?:ma|im)|\bkerrat/, /\bbolme/];
const LEVEL_WORDS = [/\bkolay|\bbasit|\bhafif/, /\borta\b/, /\bzor\b|\bzorlayalim/];

/** Yalnızca tek bir seçenek geçiyorsa onun sırası, hiç yoksa ya da birden çoksa 0 */
function readWord(s: string, words: RegExp[]): number {
  const hits = words.flatMap((w, i) => (w.test(s) ? [i + 1] : []));
  return hits.length === 1 ? hits[0] : 0;
}
const COURSES = ["mat", "turkce", "fen"] as const;
type Course = (typeof COURSES)[number];

/** Protokoldeki ders başına soru sınırı */
const MAX = 20;
const DEFAULTS: Record<Course, number> = { mat: 10, turkce: 5, fen: 5 };

const ONES: Record<string, number> = { iki: 2, uc: 3, dort: 4, bes: 5, alti: 6, yedi: 7, sekiz: 8, dokuz: 9 };
const TENS: Record<string, number> = { on: 10, yirmi: 20, otuz: 30, kirk: 40, elli: 50 };

/** Küçük harf, Türkçe harfsiz ve yazıyla sayılar rakam: "On iki Türkçe" → "12 turkce" */
function normalize(text: string): string {
  const plain = text
    .toLocaleLowerCase("tr")
    .replace(/[çğıöşüâî]/g, (c) => "cgiosuai"["çğıöşüâî".indexOf(c)]);
  return plain
    .replace(/\b(on|yirmi|otuz|kirk|elli)(?: ?(bir|iki|uc|dort|bes|alti|yedi|sekiz|dokuz))?\b/g, (_, t, o) =>
      String(TENS[t] + (o === "bir" ? 1 : (ONES[o] ?? 0))),
    )
    .replace(/\b(iki|uc|dort|bes|alti|yedi|sekiz|dokuz)\b/g, (o) => String(ONES[o]));
}

const NAME: Record<Course, string> = { mat: "mat(?:ematik)?", turkce: "turkce", fen: "fen" };
/** "matematikten", "Türkçeye" gibi ekler */
const SUFFIX = "(?:'?[a-z]{1,4})?";

/** Cümlede açıkça söylenen soru sayıları. Söylenmeyen ders sonuçta yer almaz. */
function readCounts(s: string): { counts: Partial<Record<Course, number>>; total: number | null } {
  const counts: Partial<Record<Course, number>> = {};
  const find = (pattern: (name: string) => string) => {
    for (const c of COURSES) {
      const m = s.match(new RegExp(pattern(NAME[c])));
      if (m) counts[c] = Number(m[1]);
    }
  };
  find((n) => `(\\d+) (?:tane |adet |soru )?${n}\\b`); // "10 matematik", "5 tane fen"
  if (Object.keys(counts).length === 0) find((n) => `\\b${n}${SUFFIX}:? (\\d+)(?! ?\\.)`); // "matematikten 10"
  const named = Object.keys(counts).length > 0;

  for (const c of COURSES) {
    if (new RegExp(`\\b${NAME[c]}${SUFFIX} (?:sorusu )?(?:yok|olmasin|istemiyorum|koyma|gerek yok)`).test(s)) counts[c] = 0;
    const only = new RegExp(`\\b(?:sadece|yalnizca|yalniz) (?:\\d+ )?(?:tane |adet )?${NAME[c]}\\b`).test(s);
    if (only) for (const other of COURSES) if (other !== c) counts[other] ??= 0;
  }
  // Öğretmen ders ders sayı verdiyse adı geçmeyen ders istenmiyordur
  if (named) for (const c of COURSES) counts[c] ??= 0;

  const total = s.match(/(\d+) (?:tane |adet )?soru/);
  return { counts, total: total ? Number(total[1]) : null };
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Toplamı, sayısı söylenmemiş derslere varsayılan oranla (2:1:1) dağıtır */
function distribute(counts: Partial<Record<Course, number>>, total: number | null): Record<Course, number> {
  const open = COURSES.filter((c) => counts[c] === undefined);
  const result = { ...DEFAULTS, ...counts };
  if (total !== null && open.length > 0) {
    let left = Math.max(0, total - COURSES.reduce((sum, c) => sum + (counts[c] ?? 0), 0));
    let weight = open.reduce((sum, c) => sum + DEFAULTS[c], 0);
    // Küçük paylar önce aşağı yuvarlanır, artan soru matematiğe kalır
    for (const c of [...open].reverse()) {
      result[c] = Math.floor((left * DEFAULTS[c]) / weight);
      left -= result[c];
      weight -= DEFAULTS[c];
    }
  }
  for (const c of COURSES) result[c] = clamp(result[c], 0, MAX);
  return COURSES.every((c) => result[c] === 0) ? { ...DEFAULTS } : result;
}

/**
 * Modelin JSON'unu ve öğretmenin cümlesini forma çevirir. `model` bozuk ya da yoksa (Ollama kapalı)
 * açıkça söylenenler yine okunur. Sonuç her zaman protokol sınırları içindedir.
 */
export function toPlanForm(text: string, model: unknown): PlanForm {
  const s = normalize(text);
  const m = (typeof model === "object" && model !== null ? model : {}) as Record<string, unknown>;
  const grade = s.match(/\b([1-8]) ?\.? ?(?:'?[a-z]{2,3} )?sinif/);
  const { counts, total } = readCounts(s);
  const { mat, turkce, fen } = distribute(counts, total);

  const sinif = grade ? Number(grade[1]) : 4;
  const zorluk = readWord(s, LEVEL_WORDS) || Math.max(0, LEVEL.indexOf(String(m.zorluk))) || 2;
  // Matematik yoksa odak anlamsız
  const odak = mat > 0 ? readWord(s, FOCUS_WORDS) || Math.max(0, FOCUS.indexOf(String(m.odak))) : 0;

  const parts = [mat && `${mat} matematik`, turkce && `${turkce} Türkçe`, fen && `${fen} fen`].filter(Boolean);
  const focusName = odak ? FOCUS[odak] : "";
  const aciklama = `${sinif}. sınıf, ${["kolay", "orta", "zor"][zorluk - 1]}: ${parts.join(", ")} sorusu.`;
  return { sinif, zorluk, mat, turkce, fen, odak, aciklama: focusName ? `${aciklama} Odak: ${focusName}.` : aciklama };
}
