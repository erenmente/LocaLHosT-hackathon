/**
 * Türkçe ve fen soru bankası: tohumla soru seçimi ve seçeneğe bağlı ipucu.
 * Saf TypeScript, yalnızca ortak protokol dosyasına bağlıdır.
 */
import { seededRandom } from "../protocol";
import { FEN_ITEMS } from "./fen";
import { TURKCE_ITEMS } from "./turkce";
import type { BankItem, BankQuestion, BankSubject } from "./types";

export type { BankItem, BankQuestion, BankSubject, Distractor } from "./types";
export { FEN_ITEMS, TURKCE_ITEMS };

export const BANK_ITEMS: Record<BankSubject, BankItem[]> = { turkce: TURKCE_ITEMS, fen: FEN_ITEMS };

function shuffle<T>(list: T[], rand: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function toQuestion(item: BankItem, subject: BankSubject, rand: () => number): BankQuestion {
  const hints: BankQuestion["hints"] = {};
  for (const w of item.wrong) hints[w.text] = { errorType: w.errorType, hint: w.hint };
  return {
    id: item.id,
    subject,
    skill: item.skill,
    skillNo: item.skillNo,
    text: item.text,
    choices: shuffle([item.answer, ...item.wrong.map((w) => w.text)], rand),
    answer: item.answer,
    explanation: item.explanation,
    hints,
  };
}

/**
 * Aynı (ders, sayı, tohum) her cihazda aynı soruları ve aynı seçenek sırasını verir.
 * `skills` (MEB kodları) verilirse (kişisel tekrar) o kazanımlardaki sorular öne alınır.
 * Sayı bankadan büyükse soru tekrar etmez, banka bitince başa döner.
 */
export function pickQuestions(subject: BankSubject, count: number, seed: number, skills?: string[]): BankQuestion[] {
  const rand = seededRandom(seed);
  const items = BANK_ITEMS[subject];
  let order = shuffle(items, rand);
  if (skills?.length) order = [...order.filter((i) => skills.includes(i.skill)), ...order.filter((i) => !skills.includes(i.skill))];
  const result: BankQuestion[] = [];
  for (let n = 0; n < count; n++) result.push(toQuestion(order[n % order.length], subject, rand));
  return result;
}

/** Telafi paketi (T türü): tek kazanım numarası için sorular. Bilinmeyen numarada boş liste döner. */
export function pickBySkillNo(skillNo: number, count: number, seed: number): BankQuestion[] {
  const subject: BankSubject = skillNo >= 80 ? "fen" : "turkce";
  const rand = seededRandom(seed);
  const items = shuffle(BANK_ITEMS[subject].filter((i) => i.skillNo === skillNo), rand);
  if (items.length === 0) return [];
  return Array.from({ length: count }, (_, n) => toQuestion(items[n % items.length], subject, rand));
}

export function checkBankAnswer(q: BankQuestion, given: string): boolean {
  return given === q.answer;
}

/** Yanlış seçeneğe bağlı ipucu. Doğru cevapta veya bilinmeyen seçenekte null. */
export function diagnoseBankAnswer(q: BankQuestion, given: string): { errorType: string; hint: string } | null {
  if (given === q.answer) return null;
  return q.hints[given] ?? null;
}

/** Banka tutarlılık kontrolü: hata listesi döner, boşsa sorun yok. */
export function validateBank(): string[] {
  const errors: string[] = [];
  const ids = new Set<string>();
  for (const subject of ["turkce", "fen"] as const) {
    for (const item of BANK_ITEMS[subject]) {
      if (ids.has(item.id)) errors.push(`Yinelenen id: ${item.id}`);
      ids.add(item.id);
      if (!(item.skillNo >= 1 && item.skillNo <= 255) || !item.skill) errors.push(`${item.id}: kazanım eksik`);
      const texts = [item.answer, ...item.wrong.map((w) => w.text)];
      if (new Set(texts).size !== 4) errors.push(`${item.id}: seçenekler birbirinden farklı olmalı`);
      for (const w of item.wrong) if (!w.hint.trim()) errors.push(`${item.id}: "${w.text}" için ipucu yok`);
    }
  }
  return errors;
}
