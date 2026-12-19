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
