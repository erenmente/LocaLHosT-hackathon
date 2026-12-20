/**
 * Uyarlanabilir zorluk: her kazanım için öğrenciye özel seviye (1 kolay, 2 orta, 3 zor).
 * Tamamen cihazda tutulur, ses paketine girmez. Saf fonksiyonlar: girdiyi değiştirmez, yeni nesne döner.
 * Kurallar: yeni öğrenci kolaydan (1) başlar; art arda 3 doğru seviyeyi bir artırır, art arda 2 yanlış bir düşürür;
 * seviye değişince iki seri de sıfırlanır; seviye 1–3 dışına çıkmaz.
 */

export type Difficulty = 1 | 2 | 3;

export type SkillLevel = {
  difficulty: Difficulty;
  correctStreak: number;
  wrongStreak: number;
  totalCorrect: number;
  totalWrong: number;
  /** Son cevabın zamanı (ms). Soru üretimini etkilemez, yalnızca kayıt için. */
  lastAttemptAt: number;
};

export type StudentLevels = {
  /** Kazanım kodu → seviye kaydı */
  skills: Record<string, SkillLevel>;
  /** İşlenmiş cevapların anahtarları (aynı cevap iki kez sayılmasın). Son kayıtlar tutulur. */
  processed: string[];
};

export const DEFAULT_DIFFICULTY: Difficulty = 1;
export const LEVEL_UP_STREAK = 3;
export const LEVEL_DOWN_STREAK = 2;
const MAX_PROCESSED = 500;

export function emptyLevels(): StudentLevels {
  return { skills: {}, processed: [] };
}

export function newSkillLevel(): SkillLevel {
  return { difficulty: DEFAULT_DIFFICULTY, correctStreak: 0, wrongStreak: 0, totalCorrect: 0, totalWrong: 0, lastAttemptAt: 0 };
}

/** Kazanımın kaydı; hiç cevap yoksa kolay seviyeden başlayan yeni kayıt. */
export function skillLevel(levels: StudentLevels | null | undefined, skill: string): SkillLevel {
  return levels?.skills[skill] ?? newSkillLevel();
}

export function difficultyOf(levels: StudentLevels | null | undefined, skill: string): Difficulty {
  return skillLevel(levels, skill).difficulty;
}

/** Öğrencinin hiç seviye kaydı yoksa standart plan kullanılır. */
export function hasLevels(levels: StudentLevels | null | undefined): levels is StudentLevels {
  return !!levels && Object.keys(levels.skills).length > 0;
}

/** Tek bir kaydı kurallara göre ilerletir. */
export function nextSkillLevel(old: SkillLevel, correct: boolean, at: number): SkillLevel {
  const s: SkillLevel = {
    ...old,
    correctStreak: correct ? old.correctStreak + 1 : 0,
    wrongStreak: correct ? 0 : old.wrongStreak + 1,
    totalCorrect: old.totalCorrect + (correct ? 1 : 0),
    totalWrong: old.totalWrong + (correct ? 0 : 1),
    lastAttemptAt: at,
  };
  const up = correct && s.correctStreak >= LEVEL_UP_STREAK && s.difficulty < 3;
  const down = !correct && s.wrongStreak >= LEVEL_DOWN_STREAK && s.difficulty > 1;
  if (up || down) return { ...s, difficulty: (s.difficulty + (up ? 1 : -1)) as Difficulty, correctStreak: 0, wrongStreak: 0 };
  return s;
}

/**
 * Bir cevabı işler. `attemptKey` aynı cevap için hep aynı olmalı (ör. paket + soru sırası + soru kimliği):
 * daha önce işlenmişse kayıt olduğu gibi döner.
 */
export function recordAnswer(
  levels: StudentLevels,
  skill: string,
  correct: boolean,
  attemptKey: string,
  at: number = Date.now(),
): StudentLevels {
  if (levels.processed.includes(attemptKey)) return levels;
  return {
    skills: { ...levels.skills, [skill]: nextSkillLevel(skillLevel(levels, skill), correct, at) },
    processed: [...levels.processed, attemptKey].slice(-MAX_PROCESSED),
  };
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const count = (v: unknown) => (Number.isInteger(v) && (v as number) >= 0 ? (v as number) : 0);

/** Cihazdan okunan veriyi doğrular. Bozuk ya da eski kayıtlar boş/kolay seviyeye döner, uygulama çökmez. */
export function normalizeLevels(v: unknown): StudentLevels {
  if (!isObject(v)) return emptyLevels();
  const skills: Record<string, SkillLevel> = {};
  if (isObject(v.skills)) {
    for (const [skill, raw] of Object.entries(v.skills)) {
      if (!isObject(raw)) continue;
      const d = raw.difficulty;
      skills[skill] = {
        difficulty: d === 1 || d === 2 || d === 3 ? d : DEFAULT_DIFFICULTY,
        correctStreak: count(raw.correctStreak),
        wrongStreak: count(raw.wrongStreak),
        totalCorrect: count(raw.totalCorrect),
        totalWrong: count(raw.totalWrong),
        lastAttemptAt: Number.isFinite(raw.lastAttemptAt) ? (raw.lastAttemptAt as number) : 0,
      };
    }
  }
  const processed = Array.isArray(v.processed)
    ? v.processed.filter((x): x is string => typeof x === "string").slice(-MAX_PROCESSED)
    : [];
  return { skills, processed };
}
