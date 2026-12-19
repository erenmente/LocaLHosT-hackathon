/**
 * Demo profilleri (A9). Kurgusal isimler; gerçek öğrenci verisi değil.
 * Telefon A çarpmada zayıf → buildDailyPlan sonuna 3 çarpma tekrar sorusu (review) ekler.
 * Telefon B temiz → aynı paketle yalnızca ortak sorular gelir.
 */
import { MATH_SKILLS } from "@shared/yanki/content/kazanimlar";
import type { Progress } from "@shared/yanki/seed";

export const DEMO_PROFILES: { id: "A" | "B"; label: string; description: string; progress: Progress }[] = [
  {
    id: "A",
    label: "Ayşe — çarpmada zayıf",
    description: "Çarpmada 6 sorudan 2'sini doğru yapmış. Bugünkü plana çarpma tekrar soruları eklenir.",
    progress: {
      [MATH_SKILLS.top.code]: { correct: 9, total: 10 },
      [MATH_SKILLS.cik.code]: { correct: 8, total: 10 },
      [MATH_SKILLS.carp.code]: { correct: 2, total: 6 },
      [MATH_SKILLS.bol.code]: { correct: 7, total: 9 },
    },
  },
  {
    id: "B",
    label: "Ali — yeni başlıyor",
    description: "Henüz soru çözmemiş. Yalnızca öğretmenin gönderdiği ortak plan gelir.",
    progress: {},
  },
];
