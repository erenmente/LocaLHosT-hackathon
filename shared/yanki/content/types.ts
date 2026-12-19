/**
 * Türkçe ve fen soru bankası türleri (Mali, saf TypeScript).
 * BankQuestion, docs/02-mimari.md'deki Question ile uyumludur (fazladan `hints` alanı vardır).
 */

export type BankSubject = "turkce" | "fen";

/** Soru bankası kazanımı. `no` paketin T türündeki `kazanim` parametresidir (1–255). */
export type BankSkill = {
  id: string;
  no: number;
  subject: BankSubject;
  title: string;
};

/** Yanlış seçenek: öğrenci bunu seçince gösterilecek ipucu ve hata nedeni. */
export type Distractor = { text: string; errorType: string; hint: string };

/** Bankadaki ham soru: bir doğru cevap, üç çeldirici. */
export type BankItem = {
  id: string;
  skill: string;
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
  text: string;
  choices: string[];
  answer: string;
  explanation: string;
  /** Yanlış seçenek metni → ipucu ve hata türü. */
  hints: Record<string, { errorType: string; hint: string }>;
};
