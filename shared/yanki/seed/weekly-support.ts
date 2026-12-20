/**
 * Haftalık program (W paketi) için konu desteği: hangi konu soru üretebilir, hangisi yalnızca okuma dersidir.
 * Eşleştirme konu numarası → KAZANIMLAR.kod ile yapılır. Sorular her zaman konunun kendi kazanım kodundan üretilir,
 * öğretmenin seçtiği konunun dışına çıkılmaz. Üreteci ya da yeterli bankası olmayan konu soru üretmez.
 * Not: 41 numaralı konunun anlatım kaydında MEB kodu T.4.3.8, KAZANIMLAR ve soru bankasında T.4.3.6 yazıyor.
 * İkisi de "eş anlamlı kelimeler" kazanımıdır; eşleştirme kazanım numarasıyla yapıldığı için sorular doğru konudan gelir.
 */
import { QUESTION_BANK } from "../content/banka";
import { MATH_SKILLS } from "../content/kazanimlar";
import { TOPICS, TOPIC_VERSION, type Topic } from "../topics/index";
import { kazanimBul } from "./kazanimlar";
import { ureticiler as kesirUreticileri } from "./kesirler";
import { ureticiler as olcmeUreticileri } from "./olcme";
import type { MathOp } from "./types";

/** Cihazdaki içerik sürümü. Konu kataloğu (TOPIC_VERSION) ve soru bankası bu sürüme aittir. */
export const WEEKLY_CONTENT_VERSION = TOPIC_VERSION;
/** Cihazın açabildiği içerik sürümleri. Bilinmeyen sürüm güvenle reddedilir. */
export const SUPPORTED_CONTENT_VERSIONS: readonly number[] = [WEEKLY_CONTENT_VERSION];
/** Öğretmenin seçebileceği günlük soru sayıları. 0 = yalnızca konu anlatımı (okuma dersi). */
export const QUESTION_COUNTS = [0, 5, 10, 15] as const;
export type QuestionCount = (typeof QUESTION_COUNTS)[number];

/** Soru kaynağı: dört işlem üreteci, kesir/ölçme üreteci, hazır soru bankası ya da yok (okuma dersi). */
export type QuestionSource = "dort-islem" | "kesir" | "olcme" | "banka" | null;

export type TopicSupport = {
  topicNo: number;
  title: string;
  subject: Topic["subject"];
  /** Soruların kazanım kodu (KAZANIMLAR.kod) */
  skill: string;
  /** "soru": konu anlatımı + sorular, "okuma": yalnızca konu anlatımı */
  mode: "soru" | "okuma";
  source: QuestionSource;
  /** Dört işlem konularında üreteç işlemi */
  op?: MathOp;
  /** Üretilebilecek ya da bankada bulunan farklı soru sayısı (yaklaşık üst sınır) */
  capacity: number;
  /** Bu konu için seçilebilen günlük soru sayıları (0 her konuda seçilebilir) */
  allowedCounts: QuestionCount[];
  /** Öğretmene gösterilecek kısa açıklama */
  note: string;
};

/** Kod tabanlı üreteçlerin kapasitesi: her biri 1000 tohumda en az 900 farklı soru üretir (kesirler.ts, olcme.ts test1000). */
const GENERATOR_CAPACITY = 900;
const OPS = Object.keys(MATH_SKILLS) as MathOp[];

function supportFor(topic: Topic): TopicSupport {
  const entry = kazanimBul(topic.no);
  if (!entry) throw new Error(`Tanımsız konu numarası: ${topic.no}`);
  const base = { topicNo: topic.no, title: topic.title, subject: topic.subject, skill: entry.kod };
  const op = OPS.find((o) => MATH_SKILLS[o].code === entry.kod);
  if (op)
    return { ...base, mode: "soru", source: "dort-islem", op, capacity: GENERATOR_CAPACITY, allowedCounts: [...QUESTION_COUNTS], note: "Dört işlem üreteci, öğrenci seviyesine uyarlanır." };
  if (entry.kod in kesirUreticileri)
    return { ...base, mode: "soru", source: "kesir", capacity: GENERATOR_CAPACITY, allowedCounts: [...QUESTION_COUNTS], note: "Kesir soru üreteci." };
  if (entry.kod in olcmeUreticileri)
    return { ...base, mode: "soru", source: "olcme", capacity: GENERATOR_CAPACITY, allowedCounts: [...QUESTION_COUNTS], note: "Ölçme ve problem üreteci." };
  if (entry.ders !== "mat") {
    const bank = QUESTION_BANK[entry.ders].filter((q) => q.skill === entry.kod).length;
    const allowed = QUESTION_COUNTS.filter((n) => n <= bank);
    if (allowed.length > 1)
      return { ...base, mode: "soru", source: "banka", capacity: bank, allowedCounts: allowed, note: `Soru bankasında ${bank} soru var, günde en çok ${allowed[allowed.length - 1]} soru seçilebilir.` };
    return { ...base, mode: "okuma", source: null, capacity: bank, allowedCounts: [0], note: `Soru bankasında yalnızca ${bank} soru var (en az 5 gerekli). Şimdilik yalnızca konu anlatımı.` };
  }
  return { ...base, mode: "okuma", source: null, capacity: 0, allowedCounts: [0], note: "Bu kazanım için soru üreteci yok. Yalnızca konu anlatımı." };
}

/** Konu numarası → destek durumu. Konu kataloğundaki 48 konunun hepsi burada. */
export const WEEKLY_TOPIC_SUPPORT: ReadonlyMap<number, TopicSupport> = new Map(TOPICS.map((t) => [t.no, supportFor(t)]));

export function topicSupport(topicNo: number): TopicSupport | undefined {
  return WEEKLY_TOPIC_SUPPORT.get(topicNo);
}

/** Bir gün için seçim geçerli mi? Hata mesajı döner, uygunsa null. */
export function validateWeeklyDay(topicNo: number, questions: number): string | null {
  const s = topicSupport(topicNo);
  if (!s) return `Konu ${topicNo} cihazdaki katalogda yok.`;
  if (!(s.allowedCounts as number[]).includes(questions)) {
    if (s.mode === "okuma") return `"${s.title}" yalnızca konu anlatımı olarak gönderilebilir (soru sayısı 0). ${s.note}`;
    return `"${s.title}" için soru sayısı ${s.allowedCounts.join(", ")} olabilir. ${s.note}`;
  }
  return null;
}
