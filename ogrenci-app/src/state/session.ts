/**
 * Bir günlük planın akışı (A6). Saf fonksiyonlar: girdiyi değiştirmez, yeni nesne döner (React state ile uyumlu).
 * Akış: soru → yanlışsa ipucu → varsa ara soru → asıl soruya dönüş → ... → bitti.
 * Kurallar:
 * - İlerleme (Progress) yalnızca asıl sorunun İLK cevabıyla güncellenir. Ara soru (step) sayılmaz.
 * - Asıl soruda ikinci yanlışta doğru cevap mesajda gösterilir ve otomatik olarak sonraki soruya geçilir.
 * - results yalnızca asıl soruların ilk denemelerini tutar (gün sonu özeti bundan çıkar).
 * - Uyarlanabilir zorluk: seviye kaydı (levels) verilirse asıl sorunun ilk cevabı o kazanımın seviyesini günceller.
 *   Seviye değişirse yalnızca sonraki soruların zorluğu değişir, çözülmüş sorular aynı kalır.
 */
import { buildPersonalPlan, checkAnswer, diagnose, difficultyOf, personalizePlan, recordAnswer, updateProgress } from "@shared/yanki/seed";
import type { Progress, Question, StudentLevels, Subject } from "@shared/yanki/seed";
import type { Packet } from "@shared/yanki/protocol";

export type Attempt = {
  questionId: string;
  skill: string;
  subject: Subject;
  given: string;
  correct: boolean;
  errorType?: string;
  review?: boolean;
};

export type SessionPhase = "soru" | "ipucu" | "ara-soru" | "bitti";

export type SessionState = {
  packetRaw: string;
  day: number;
  questions: Question[];
  index: number;
  phase: SessionPhase;
  hint: string | null;
  stepQuestion: Question | null;
  firstTry: boolean;
  results: Attempt[];
  /** T paketiyle gelen ders: sorulardan önce okunacak konu notları. Günlük planda yok. */
  lesson?: { title: string; notes: string[] } | null;
  /** Seviyeden bağımsız standart sorular (questions ile aynı sırada). Seviye değişince kalan sorular bunlardan kurulur. Eski kayıtlarda yok. */
  slots?: Question[];
};

const PRAISE = ["Harika!", "Çok güzel!", "Aferin sana!", "Süpersin!", "Doğru bildin!"];

export function startSession(
  packet: Packet,
  packetRaw: string,
  progress: Progress,
  lesson: SessionState["lesson"] = null,
  levels?: StudentLevels | null,
): SessionState {
  const { questions, slots } = buildPersonalPlan(packet, progress, levels);
  return {
    ...(levels ? { slots } : {}),
    lesson,
    packetRaw,
    day: packet.params[2] ?? 0,
    questions,
    index: 0,
    phase: questions.length === 0 ? "bitti" : "soru",
    hint: null,
    stepQuestion: null,
    firstTry: true,
    results: [],
  };
}

/** Ekranda gösterilecek soru: ara-soru fazında ara soru, bitti fazında null. İpucu fazında asıl soru. */
export function currentQuestion(s: SessionState): Question | null {
  if (s.phase === "bitti") return null;
  if (s.phase === "ara-soru" && s.stepQuestion) return s.stepQuestion;
  return s.questions[s.index] ?? null;
}

/** Sonraki asıl soruya geçer; soru kalmadıysa 'bitti'. */
function advance(s: SessionState): SessionState {
  const index = s.index + 1;
  return {
    ...s,
    index,
    phase: index >= s.questions.length ? "bitti" : "soru",
    hint: null,
    stepQuestion: null,
    firstTry: true,
  };
}

function finishMessage(next: SessionState, text: string): string {
  return next.phase === "bitti" ? `${text} Bugünkü planı bitirdin.` : text;
}

/** Aynı cevabın anahtarı: aynı paket, aynı sıra, aynı soru. Seviye kaydı bu anahtarı bir kez işler. */
export function attemptKey(s: SessionState, q: Question): string {
  return `${s.packetRaw}#${s.index}#${q.id}`;
}

export function answer(
  s: SessionState,
  given: string,
  progress: Progress,
  levels?: StudentLevels,
  now: number = Date.now(),
): { session: SessionState; progress: Progress; correct: boolean; message: string; levels?: StudentLevels } {
  const out = answerInner(s, given, progress, levels, now);
  return levels ? out : { session: out.session, progress: out.progress, correct: out.correct, message: out.message };
}

function answerInner(
  s: SessionState,
  given: string,
  progress: Progress,
  levels: StudentLevels | undefined,
  now: number,
): { session: SessionState; progress: Progress; correct: boolean; message: string; levels?: StudentLevels } {
  if (s.phase === "bitti") return { session: s, progress, correct: false, message: "", levels };

  // Ara soru: doğru da olsa yanlış da olsa asıl soruya dönülür, ilerlemeye sayılmaz
  if (s.phase === "ara-soru" && s.stepQuestion) {
    const ok = checkAnswer(s.stepQuestion, given);
    const session: SessionState = { ...s, phase: "soru", stepQuestion: null };
    const message = ok
      ? "Harika! Şimdi asıl soruyu bir daha dene."
      : `Bu sorunun cevabı ${s.stepQuestion.answer} olacaktı. Şimdi asıl soruyu bir daha dene.`;
    return { session, progress, correct: ok, message, levels };
  }

  // 'soru' ya da 'ipucu' fazı: asıl soru cevaplanıyor
  const q = s.questions[s.index];
  if (!q) return { session: { ...s, phase: "bitti" }, progress, correct: false, message: "", levels };

  const ok = checkAnswer(q, given);
  const diagnosis = ok ? null : diagnose(q, given);
  let nextProgress = progress;
  let nextLevels = levels;
  let questions = s.questions;
  let results = s.results;
  if (s.firstTry) {
    const key = attemptKey(s, q);
    // Bu cevap daha önce işlendiyse (ör. aynı kayıt iki kez geldi) ilerleme ve seviye bir daha değişmez
    const duplicate = !!levels && levels.processed.includes(key);
    if (!duplicate) nextProgress = updateProgress(progress, q, ok);
    if (levels && !duplicate && !q.step) {
      nextLevels = recordAnswer(levels, q.skill, ok, key, now);
      // Seviye değiştiyse kalan soruları yeni seviyeyle kur; bu soru ve öncekiler aynı kalır
      if (s.slots && s.slots.length === s.questions.length && difficultyOf(levels, q.skill) !== difficultyOf(nextLevels, q.skill))
        questions = personalizePlan(s.slots, nextLevels, s.questions, s.index + 1);
    }
    const attempt: Attempt = { questionId: q.id, skill: q.skill, subject: q.subject, given, correct: ok };
    if (diagnosis) attempt.errorType = diagnosis.errorType;
    if (q.review) attempt.review = true;
    results = [...results, attempt];
  }
  const base: SessionState = { ...s, questions, results };

  if (ok) {
    const next = advance(base);
    const text = s.firstTry ? PRAISE[s.index % PRAISE.length] : "Doğru! Bu sefer buldun.";
    return { session: next, progress: nextProgress, correct: true, message: finishMessage(next, text), levels: nextLevels };
  }

  // İkinci yanlış: doğru cevabı göster, sonraki soruya geç
  if (!s.firstTry) {
    const next = advance(base);
    const text = `Doğru cevap: ${q.answer}. Sorun değil, sıradaki soruya geçelim.`;
    return { session: next, progress: nextProgress, correct: false, message: finishMessage(next, text), levels: nextLevels };
  }

  // İlk yanlış: nedeni biliniyorsa ipucu, bilinmiyorsa tekrar dene
  if (diagnosis) {
    const session: SessionState = {
      ...base,
      phase: "ipucu",
      hint: diagnosis.hint,
      stepQuestion: diagnosis.stepQuestion ?? null,
      firstTry: false,
    };
    return { session, progress: nextProgress, correct: false, message: "Bir daha bakalım. İpucunu oku.", levels: nextLevels };
  }
  const session: SessionState = { ...base, phase: "soru", hint: null, stepQuestion: null, firstTry: false };
  return { session, progress: nextProgress, correct: false, message: "Olmadı. Bir daha dene!", levels: nextLevels };
}

/** İpucundan sonra: ara soru varsa ona, yoksa aynı soruya dönülür. */
export function continueAfterHint(s: SessionState): SessionState {
  if (s.phase !== "ipucu") return s;
  return s.stepQuestion ? { ...s, phase: "ara-soru" } : { ...s, phase: "soru" };
}

/** Soruyu geçer (ör. çocuk takıldığında). İlerleme güncellenmez. */
export function skipQuestion(s: SessionState): SessionState {
  if (s.phase === "bitti") return s;
  return advance(s);
}

/** Gün sonu özeti: toplam asıl soru sayısı ve ilk denemede doğru sayısı, ders ders. */
export function summary(s: SessionState): {
  total: number;
  correct: number;
  bySubject: Record<Subject, { correct: number; total: number }>;
} {
  const bySubject: Record<Subject, { correct: number; total: number }> = {
    mat: { correct: 0, total: 0 },
    turkce: { correct: 0, total: 0 },
    fen: { correct: 0, total: 0 },
  };
  for (const q of s.questions) bySubject[q.subject].total++;
  let correct = 0;
  for (const r of s.results) {
    if (!r.correct) continue;
    correct++;
    bySubject[r.subject].correct++;
  }
  return { total: s.questions.length, correct, bySubject };
}
