import type { MathOp } from "../seed/types";

/**
 * MEB 4. sınıf matematik kazanımları (motorun soru ürettiği dört işlem).
 * Türkçe ve fen kazanımları soru bankasıyla birlikte eklenecek.
 */
export const MATH_SKILLS: Record<MathOp, { code: string; label: string }> = {
  top: { code: "M.4.1.2.1", label: "Doğal sayılarla toplama" },
  cik: { code: "M.4.1.3.1", label: "Doğal sayılarla çıkarma" },
  carp: { code: "M.4.1.4.1", label: "Doğal sayılarla çarpma" },
  bol: { code: "M.4.1.5.1", label: "Doğal sayılarla bölme" },
};

/** Kesir kazanımları. Kaynak: MEB Matematik Dersi Öğretim Programı (2018), s. 47 */
export const FRACTION_SKILLS = {
  "M.4.1.6.1": "Basit, bileşik ve tam sayılı kesirler",
  "M.4.1.6.2": "Birim kesirleri sıralama",
  "M.4.1.6.3": "Bir çokluğun kesir kadarını bulma",
  "M.4.1.6.4": "Paydaları eşit kesirleri karşılaştırma",
  "M.4.1.7.1": "Paydaları eşit kesirlerle toplama ve çıkarma",
  "M.4.1.7.2": "Kesir problemleri",
} as const;
