/** Öğrenme motorunun ortak tipleri. Hem APK hem öğretmen paneli kullanır. */

export type Subject = "mat" | "turkce" | "fen";

export type MathOp = "top" | "cik" | "carp" | "bol";

export type Question = {
  /** ör. "mat-top-35-27" */
  id: string;
  subject: Subject;
  /** Kazanım kodu, ör. "M.4.1.2.1" */
  skill: string;
  text: string;
  /** Çoktan seçmeli ise seçenekler */
  choices?: string[];
  answer: string;
  /** Matematik sorularında işlem ve sayılar (hata teşhisi bunu kullanır) */
  math?: { op: MathOp; a: number; b: number };
  /** Çoktan seçmelide yanlış seçenek → ipucu */
  choiceHints?: Record<string, string>;
  /** Çocuğun zayıf olduğu konudan eklenen kişisel tekrar sorusu */
  review?: boolean;
  /** İpucundan sonra gelen ara soru. İlerlemeye sayılmaz. */
  step?: boolean;
  /** Öğrencinin seviyesine göre üretilen soru (1 kolay, 3 zor) ve işlemi, ör. "35 + 7" ya da "1245 + 368 + 497" */
  adaptive?: { difficulty: 1 | 2 | 3; expr: string };
};

export type ErrorType =
  | "elde" // eldeyi eklemeyi unutmuş
  | "elde-yazma" // eldeyi ayırmadan yazmış (35 + 27 = 512)
  | "onluk-bozma" // her basamakta büyükten küçüğü çıkarmış
  | "onluk-eksiltme" // bozduğu basamağı bir azaltmamış
  | "basamak" // yan yana iki rakamı yer değiştirmiş
  | "carpim-tablosu" // komşu çarpımın sonucunu yazmış
  | "basamak-kaydirma" // onluklarla çarpımı kaydırmamış
  | "bolme-yakin" // bölümü 1 eksik ya da 1 fazla bulmuş
  | "islem" // başka işlem yapmış
  | "secenek"; // çoktan seçmelide ipucu tanımlı yanlış seçenek

/** null: cevap doğru ya da hatanın nedeni bilinmiyor */
export type Diagnosis = { errorType: ErrorType; hint: string; stepQuestion?: Question } | null;

/** Kazanım kodu → kaç soru çözüldü, kaçı doğru. localStorage'a JSON olarak yazılabilir. */
export type Progress = Record<string, { correct: number; total: number }>;
