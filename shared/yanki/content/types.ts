/**
 * Türkçe ve fen soru bankası türleri (Mali, saf TypeScript).
 * BankQuestion, docs/02-mimari.md'deki Question ile uyumludur (fazladan `hints` alanı vardır).
 */

export type BankSubject = "turkce" | "fen";

/** Yanlış seçenek: öğrenci bunu seçince gösterilecek ipucu ve hata nedeni. */
export type Distractor = { text: string; errorType: string; hint: string };

/** Bankadaki ham soru: bir doğru cevap, üç çeldirici. */
export type BankItem = {
  id: string;
  /** MEB kazanım kodu (shared/yanki/seed/kazanimlar.ts) */
  skill: string;
  /** Telafi paketindeki kazanım numarası */
  skillNo: number;
  text: string;
  answer: string;
  /** Doğru cevap görününce çocuğa gösterilen kısa açıklama. */
  explanation: string;
  wrong: [Distractor, Distractor, Distractor];
};

/** Öğrenciye giden soru: seçenekler tohumla karıştırılmış, ipuçları seçeneğe bağlı. */
export type BankQuestion = {
  id: string;
  subject: BankSubject;
  skill: string;
  skillNo: number;
  text: string;
  choices: string[];
  answer: string;
  explanation: string;
  /** Yanlış seçenek metni → ipucu ve hata türü. */
  hints: Record<string, { errorType: string; hint: string }>;
};
