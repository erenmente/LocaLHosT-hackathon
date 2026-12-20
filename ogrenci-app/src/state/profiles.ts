/**
 * Demo profilleri (A9). Kurgusal isimler; gerçek öğrenci verisi değil.
 * Aynı ses paketi her profilde o telefonun geçmişine göre açılır:
 * Telefon A çarpmada kolay seviyede → çarpma soruları kolaylaşır, sona 3 çarpma tekrar sorusu (review) eklenir.
 * Telefon B temiz → aynı paketle yalnızca ortak standart sorular gelir (ilk soru 35 + 27).
 * Telefon C toplama ve çarpmada zor seviyede → bu sorular iki aşamalı problemlere dönüşür.
 */
import { MATH_SKILLS } from "@shared/yanki/content/kazanimlar";
import type { Difficulty, Progress, SkillLevel, StudentLevels } from "@shared/yanki/seed";

/** Demo kaydı: seviye ve sayılar sabit, zaman örnek bir tarih (soru üretimini etkilemez) */
function level(difficulty: Difficulty, totalCorrect: number, totalWrong: number): SkillLevel {
  return { difficulty, correctStreak: 0, wrongStreak: 0, totalCorrect, totalWrong, lastAttemptAt: Date.UTC(2026, 11, 19) };
}

export const DEMO_PROFILES: { id: "A" | "B" | "C"; label: string; description: string; progress: Progress; levels: StudentLevels }[] = [
  {
    id: "A",
    label: "Ayşe — çarpmaya yeni alışıyor",
    description: "Çarpmada 6 sorudan 2'sini doğru yapmış. Çarpma soruları kolay gelir, sona çarpma tekrar soruları eklenir.",
    progress: {
      [MATH_SKILLS.top.code]: { correct: 9, total: 10 },
      [MATH_SKILLS.cik.code]: { correct: 8, total: 10 },
      [MATH_SKILLS.carp.code]: { correct: 2, total: 6 },
      [MATH_SKILLS.bol.code]: { correct: 7, total: 9 },
    },
    levels: {
      skills: { [MATH_SKILLS.carp.code]: level(1, 2, 4) },
      processed: [],
    },
  },
  {
    id: "B",
    label: "Ali — yeni başlıyor",
    description: "Henüz soru çözmemiş. Yalnızca öğretmenin gönderdiği ortak plan gelir.",
    progress: {},
    levels: { skills: {}, processed: [] },
  },
  {
    id: "C",
    label: "Can — toplama ve çarpmada hızlı",
    description: "Toplama ve çarpmada art arda doğru yapmış. Bu konularda iki aşamalı problemler gelir.",
    progress: {
      [MATH_SKILLS.top.code]: { correct: 12, total: 12 },
      [MATH_SKILLS.carp.code]: { correct: 10, total: 11 },
    },
    levels: {
      skills: { [MATH_SKILLS.top.code]: level(3, 12, 0), [MATH_SKILLS.carp.code]: level(3, 10, 1) },
      processed: [],
    },
  },
];
