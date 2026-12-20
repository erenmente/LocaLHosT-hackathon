import { QUESTION_BANK } from "../content/banka";
import { MATH_SKILLS } from "../content/kazanimlar";
import { lessonForPacket } from "../lessons";
import { seededRandom, type Packet } from "../protocol";
import { ureticiler as kesirler, type FractionCode } from "./kesirler";
import { ureticiler as olcme, type MeasurementCode } from "./olcme";
import { difficultyOf, type Difficulty, type StudentLevels } from "./adaptive";
import { generateMath } from "./math";
import { generateLeveledMath, LEVELED_SKILLS } from "./math-levels";
import type { MathOp, Progress, Question } from "./types";

/** Paketteki odak numarası sırası: 1 toplama, 2 çıkarma, 3 çarpma, 4 bölme */
const OPS: MathOp[] = ["top", "cik", "carp", "bol"];

/** Zorluğa göre sorulabilecek kesir kazanımları */
const FRACTIONS_BY_LEVEL: Record<number, FractionCode[]> = {
  1: ["M.4.1.6.1", "M.4.1.6.2", "M.4.1.6.4"],
  2: ["M.4.1.6.1", "M.4.1.6.2", "M.4.1.6.4", "M.4.1.6.3", "M.4.1.7.1"],
  3: ["M.4.1.6.1", "M.4.1.6.2", "M.4.1.6.4", "M.4.1.6.3", "M.4.1.7.1", "M.4.1.7.2"],
};

const ureticiler = { ...kesirler, ...olcme };
const measurementCodes = Object.keys(olcme) as MeasurementCode[];
type SkillCode = keyof typeof ureticiler;
type Topic = MathOp | "kesir" | MeasurementCode;

/** Kişisel tekrar: en az 3 soru çözülmüş ve başarı %60'ın altındaysa 3 ek soru */
const REVIEW_MIN_TOTAL = 3;
const REVIEW_BELOW = 0.6;
const REVIEW_COUNT = 3;

/**
 * İçerik 4. sınıf için yazıldı. Diğer sınıflarda yalnızca dört işlemin sayıları kayar:
 * alt sınıflarda bir basamak kolay (en az 0), üst sınıflarda bir basamak zor (en çok 3).
 * Kesir, ölçme, Türkçe ve fen soruları her sınıfta 4. sınıf içeriğidir.
 */
function levelForGrade(grade: number, level: number): number {
  if (grade < 4) return level - 1;
  return grade > 4 ? Math.min(3, level + 1) : level;
}

const isOp = (topic: string): topic is MathOp => (OPS as string[]).includes(topic);

function shuffle<T>(items: T[], rng: () => number): T[] {
  const list = [...items];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

/**
 * Odak varsa soruların yarısı odaktan, kalanı diğer işlemlerden sırayla.
 * Odak yoksa önce dört işlem ve kesirler eşit dağılır.
 */
function pickTopics(count: number, focus: number): Topic[] {
  const focusOp = OPS[focus - 1];
  const others: Topic[] = focusOp ? OPS.filter((op) => op !== focusOp) : [...OPS, "kesir"];
  const focusCount = focusOp ? Math.ceil(count / 2) : 0;
  return Array.from({ length: count }, (_, i) => (i < focusCount ? focusOp : others[(i - focusCount) % others.length]));
}

function generateChoice(rng: () => number, code: SkillCode, seen: Set<string>): Question {
  for (let attempt = 0; ; attempt++) {
    const q = ureticiler[code](Math.floor(rng() * 2 ** 32));
    if (seen.has(q.text) && attempt < 500) continue;
    seen.add(q.text);
    return q;
  }
}

/** Başarısı en düşük matematik konusu: dört işlemden biri ya da çoktan seçmeli bir kazanım */
function weakestTopic(progress: Progress, includeMeasurements: boolean): MathOp | SkillCode | null {
  const topics: (MathOp | SkillCode)[] = [...OPS, ...(Object.keys(kesirler) as FractionCode[])];
  if (includeMeasurements) topics.push(...measurementCodes);
  const rate = (topic: MathOp | SkillCode) => {
    const p = progress[isOp(topic) ? MATH_SKILLS[topic].code : topic];
    return p && p.total >= REVIEW_MIN_TOTAL ? p.correct / p.total : 1;
  };
  const weakest = topics.reduce((min, topic) => (rate(topic) < rate(min) ? topic : min));
  return rate(weakest) < REVIEW_BELOW ? weakest : null;
}

/**
 * T paketi yalnızca seçilen dersin alıştırmalarını, G paketi günlük planı üretir.
 * Ortak sorular yalnızca pakete bağlıdır, her telefonda aynıdır. Kişisel tekrar soruları
 * (`review: true`) ilerlemeye göre matematiğin sonuna eklenir ve ortak soruları değiştirmez.
 * `levels` (öğrencinin kazanım seviyeleri) verilirse dört işlem soruları öğrencinin seviyesine göre
 * kolaylaşır ya da zorlaşır (bkz. buildPersonalPlan). Seviye kaydı yoksa plan aynen standart kalır.
 */
export function buildDailyPlan(packet: Packet, progress: Progress = {}, levels?: StudentLevels | null): Question[] {
  return buildPersonalPlan(packet, progress, levels).questions;
}

/** Değişiklik öncesi standart plan. Yeni öğrenci ve öğretmen önizlemesi bunu görür. */
function standardPlan(packet: Packet, progress: Progress): Question[] {
  if (packet.template === "T") {
    const lesson = lessonForPacket(packet);
    if (!lesson) return [];
    const [, , , count, seed] = packet.params;
    const rng = seededRandom(seed);
    const seen = new Set<string>();
    return Array.from({ length: count }, () => generateChoice(rng, lesson.skill, seen));
  }
  if (packet.template !== "G") return [];
  const [, grade, day, level, mathCount, turkishCount, scienceCount, focus, seed] = packet.params;
  // Gün ile tohum ayrı ayrı etki etsin: (tohum 10, gün 2) ile (tohum 11, gün 1) farklı plan verir
  const base = seed * 367 + day;

  const opLevel = levelForGrade(grade, level);
  const rng = seededRandom(base);
  const seen = new Set<string>();
  const fractions = FRACTIONS_BY_LEVEL[level];
  const topics = shuffle(pickTopics(mathCount, focus), rng);
  // Odaksız planların yaklaşık üçte birinde rastgele bir işlemi değiştir.
  // Karıştırma sayesinde ilk işlem her zaman aynı konu olmaz.
  if (focus === 0 && rng() < 1 / 3) {
    const i = topics.findIndex(isOp);
    if (i >= 0) topics[i] = measurementCodes[Math.floor(rng() * measurementCodes.length)];
  }
  const math = topics.map((topic) => {
    if (isOp(topic)) return generateMath(rng, topic, opLevel, seen);
    const code = topic === "kesir" ? fractions[Math.floor(rng() * fractions.length)] : topic;
    return generateChoice(rng, code, seen);
  });

  const weak = mathCount > 0 ? weakestTopic(progress, focus === 0) : null;
  const reviewRng = seededRandom(base ^ 0x5eed0000);
  const review = weak
    ? Array.from({ length: REVIEW_COUNT }, () => ({
        ...(isOp(weak) ? generateMath(reviewRng, weak, opLevel, seen) : generateChoice(reviewRng, weak, seen)),
        review: true,
      }))
    : [];

  const turkish = shuffle(QUESTION_BANK.turkce, seededRandom(base ^ 0x10000000)).slice(0, turkishCount);
  const science = shuffle(QUESTION_BANK.fen, seededRandom(base ^ 0x20000000)).slice(0, scienceCount);
  return [...math, ...review, ...turkish, ...science];
}

/** Çözülen soruyu ilerlemeye ekler, yeni nesne döner. Sorunun ilk cevabıyla bir kez çağırın. */
export function updateProgress(progress: Progress, q: Question, correct: boolean): Progress {
  if (q.step) return progress;
  const old = progress[q.skill] ?? { correct: 0, total: 0 };
  return { ...progress, [q.skill]: { correct: old.correct + (correct ? 1 : 0), total: old.total + 1 } };
}

// ---- Uyarlanabilir zorluk ----

/** FNV-1a: metinden 32 bitlik tohum (aynı metin her cihazda aynı tohumu verir) */
function hashSeed(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * Bir plan yuvasındaki standart soruyu öğrencinin seviyesine göre değiştirir. Yalnızca dört işlem soruları
 * değişir, işlem (kazanım) hep aynı kalır: öğretmenin seçtiği konunun dışına çıkılmaz.
 * Seviye 2 ya da desteklenmeyen kazanım: standart soru aynen kalır.
 */
export function personalizeQuestion(slot: Question, index: number, difficulty: Difficulty, seen: Set<string>): Question {
  const op = slot.math && !slot.step && LEVELED_SKILLS[slot.skill] === slot.math.op ? slot.math.op : null;
  if (!op || difficulty === 2) return slot;
  const rng = seededRandom(hashSeed(`${slot.id}|${index}|${difficulty}`));
  const q = generateLeveledMath(rng, op, difficulty, seen);
  return slot.review ? { ...q, review: true } : q;
}

/**
 * Standart yuvalardan kişisel soruları kurar. `from` öncesindeki sorular `keep`'ten aynen alınır:
 * çözülmüş sorular geriye dönük değişmez, yeni seviye yalnızca sonraki sorulara uygulanır.
 * Aynı yuvalar, aynı seviyeler ve aynı `keep` her zaman aynı sonucu verir.
 */
export function personalizePlan(slots: Question[], levels: StudentLevels | null | undefined, keep: Question[] = [], from = 0): Question[] {
  const seen = new Set(slots.flatMap((q) => [q.text, q.id]));
  const out: Question[] = [];
  slots.forEach((slot, i) => {
    const q = i < from && keep[i] ? keep[i] : personalizeQuestion(slot, i, difficultyOf(levels, slot.skill), seen);
    seen.add(q.text);
    seen.add(q.id);
    out.push(q);
  });
  return out;
}

/** Plandaki matematik kazanımları arasında başarısı en düşük olan (yalnızca öğretmenin gönderdiği konular). */
function weakestInPlan(skills: string[], progress: Progress, levels: StudentLevels): string | null {
  const rate = (skill: string) => {
    const l = levels.skills[skill];
    const p = progress[skill];
    const rates: number[] = [];
    const tried = l ? l.totalCorrect + l.totalWrong : 0;
    if (l && tried >= REVIEW_MIN_TOTAL) rates.push(l.totalCorrect / tried);
    if (p && p.total >= REVIEW_MIN_TOTAL) rates.push(p.correct / p.total);
    const r = rates.length ? Math.min(...rates) : 1;
    // Kolay seviyeye düşmüş kazanım zorlanılan kazanım sayılır
    return l?.difficulty === 1 ? Math.min(r, REVIEW_BELOW - 0.1) : r;
  };
  let weakest: string | null = null;
  for (const skill of skills) if (rate(skill) < REVIEW_BELOW && (weakest === null || rate(skill) < rate(weakest))) weakest = skill;
  return weakest;
}

/**
 * Kişisel plan. `slots` seviyeden bağımsız standart sorulardır (oturumda saklanır, seviye değişince
 * kalan sorular bunlardan yeniden kurulur), `questions` öğrencinin göreceği sorulardır.
 * Seviye kaydı verilmezse (öğretmen önizlemesi) ikisi de standart plandır; boş kayıt yeni öğrencidir ve kolaydan başlar.
 * Seviye kaydı varsa tekrar soruları yalnızca plandaki matematik kazanımlarından, en çok zorlanılandan seçilir.
 * Öğrenci geçmişi ses paketine girmez: aynı paket her telefonda o telefonun geçmişine göre açılır.
 */
export function buildPersonalPlan(
  packet: Packet,
  progress: Progress = {},
  levels?: StudentLevels | null,
): { questions: Question[]; slots: Question[] } {
  // Seviye kaydı hiç verilmediyse (öğretmen önizlemesi) standart plan. Telefon her zaman bir kayıt verir;
  // boş kayıt = yeni öğrenci, dört işlem soruları kolaydan başlar (DEFAULT_DIFFICULTY).
  if (!levels) {
    const questions = standardPlan(packet, progress);
    return { questions, slots: questions };
  }
  const common = standardPlan(packet, {});
  let slots = common;
  if (packet.template === "G") {
    const [, grade, day, level, , , , , seed] = packet.params;
    const base = seed * 367 + day;
    const math = common.filter((q) => q.subject === "mat");
    const rest = common.filter((q) => q.subject !== "mat");
    const skills = [...new Set(math.map((q) => q.skill))];
    const weak = weakestInPlan(skills, progress, levels);
    const seen = new Set<string>();
    for (const q of math) {
      seen.add(q.text);
      if (q.math) {
        const { op, a, b } = q.math;
        seen.add(`${op}-${(op === "top" || op === "carp" ? [Math.min(a, b), Math.max(a, b)] : [a, b]).join("-")}`);
      }
    }
    const reviewRng = seededRandom(base ^ 0x5eed0000);
    const opLevel = levelForGrade(grade, level);
    const op = weak ? LEVELED_SKILLS[weak] : undefined;
    const review = weak && (op || weak in ureticiler)
      ? Array.from({ length: REVIEW_COUNT }, () => ({
          ...(op ? generateMath(reviewRng, op, opLevel, seen) : generateChoice(reviewRng, weak as SkillCode, seen)),
          review: true,
        }))
      : [];
    slots = [...math, ...review, ...rest];
  }
  return { questions: personalizePlan(slots, levels), slots };
}
