import { QUESTION_BANK } from "../content/banka";
import { MATH_SKILLS } from "../content/kazanimlar";
import { seededRandom, type Packet } from "../protocol";
import { generateMath } from "./math";
import type { MathOp, Progress, Question } from "./types";

/** Paketteki odak numarası sırası: 1 toplama, 2 çıkarma, 3 çarpma, 4 bölme */
const OPS: MathOp[] = ["top", "cik", "carp", "bol"];

/** Kişisel tekrar: en az 3 soru çözülmüş ve başarı %60'ın altındaysa 3 ek soru */
const REVIEW_MIN_TOTAL = 3;
const REVIEW_BELOW = 0.6;
const REVIEW_COUNT = 3;

function shuffle<T>(items: T[], rng: () => number): T[] {
  const list = [...items];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

/** Odak varsa soruların yarısı odaktan, kalanı diğer işlemlerden sırayla */
function pickOps(count: number, focus: number): MathOp[] {
  const focusOp = OPS[focus - 1];
  const others = OPS.filter((op) => op !== focusOp);
  const focusCount = focusOp ? Math.ceil(count / 2) : 0;
  return Array.from({ length: count }, (_, i) => (i < focusCount ? focusOp : others[(i - focusCount) % others.length]));
}

function weakestOp(progress: Progress): MathOp | null {
  const rate = (op: MathOp) => {
    const p = progress[MATH_SKILLS[op].code];
    return p && p.total >= REVIEW_MIN_TOTAL ? p.correct / p.total : 1;
  };
  const weakest = OPS.reduce((min, op) => (rate(op) < rate(min) ? op : min));
  return rate(weakest) < REVIEW_BELOW ? weakest : null;
}

/**
 * Günlük plan paketinden (tür G) soru listesini üretir.
 * Ortak sorular yalnızca pakete bağlıdır, her telefonda aynıdır. Kişisel tekrar soruları
 * (`review: true`) ilerlemeye göre matematiğin sonuna eklenir ve ortak soruları değiştirmez.
 */
export function buildDailyPlan(packet: Packet, progress: Progress = {}): Question[] {
  if (packet.template !== "G") return [];
  const [, , day, level, mathCount, turkishCount, scienceCount, focus, seed] = packet.params;
  // Gün ile tohum ayrı ayrı etki etsin: (tohum 10, gün 2) ile (tohum 11, gün 1) farklı plan verir
  const base = seed * 367 + day;

  const rng = seededRandom(base);
  const seen = new Set<string>();
  const math = shuffle(pickOps(mathCount, focus), rng).map((op) => generateMath(rng, op, level, seen));

  const weak = mathCount > 0 ? weakestOp(progress) : null;
  const reviewRng = seededRandom(base ^ 0x5eed0000);
  const review = weak
    ? Array.from({ length: REVIEW_COUNT }, () => ({ ...generateMath(reviewRng, weak, level, seen), review: true }))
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
