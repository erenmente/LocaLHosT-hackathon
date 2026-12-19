/**
 * Türkçe ve fen soru bankası türleri (Mali, saf TypeScript).
 * Ham maddeler; banka.ts bunları seed/types.ts'teki Question'a çevirir.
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
