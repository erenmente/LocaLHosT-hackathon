/**
 * Haftalık program (W paketi) için öğrenci cihazındaki üretim ve ilerleme kaydı. Saf fonksiyonlar, ağ yok.
 * - Her gün için tohum paketten deterministik türetilir (deriveDaySeed).
 * - Sorular yalnızca o günün konusunun kazanımından gelir. Soru kaynağı olmayan konu okuma dersidir (soru yok).
 * - Uyarlanabilir zorluk (adaptive.ts) yalnızca dört işlem sorularının sayılarını öğrencinin seviyesine göre değiştirir,
 *   kazanım aynı kalır. Aynı paket + aynı seviye kaydı her zaman aynı soruları verir.
 * - Aynı yayının tekrar alınması ilerlemeyi sıfırlamaz (receiveWeekly).
 */
import { QUESTION_BANK } from "../content/banka";
import { seededRandom } from "../protocol";
import { findTopic, type Topic } from "../topics/index";
import { decodeWeekly, encodeWeekly, weeklyDayDate, type WeeklyPacket } from "../weekly";
import type { StudentLevels } from "./adaptive";
import { ureticiler as kesirUreticileri } from "./kesirler";
import { generateMath } from "./math";
import { ureticiler as olcmeUreticileri } from "./olcme";
import { personalizePlan } from "./plan";
import type { Question } from "./types";
import { topicSupport, type TopicSupport } from "./weekly-support";

const choiceGenerators: Record<string, (seed: number) => Question> = { ...kesirUreticileri, ...olcmeUreticileri };
/** Dört işlem standart yuvaları orta sayı aralığında üretilir; seviye kaydı varsa adaptive.ts uyarlar. */
const STANDARD_OP_LEVEL = 2;

/** FNV-1a ile 32 bit karıştırma (her cihazda aynı) */
function hash32(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Programın i. günü için tohum. Paketin tohumu, gün sırası ve konusu birlikte etkiler. */
export function deriveDaySeed(p: WeeklyPacket, dayIndex: number): number {
  const day = p.days[dayIndex];
  if (!day) throw new RangeError(`Programda ${dayIndex + 1}. gün yok.`);
  return hash32(`W${p.contentVersion}|${p.seed}|${dayIndex}|${day.topic}`);
}

export type WeeklyDayPlan = {
  dayIndex: number;
  date: string;
  topic: Topic;
  support: TopicSupport;
  /** "soru": anlatım + sorular, "okuma": yalnızca anlatım */
  mode: "soru" | "okuma";
  /** Seviyeden bağımsız standart sorular (oturumda saklanır; seviye değişince kalan sorular bundan kurulur) */
  slots: Question[];
  /** Öğrencinin göreceği sorular */
  questions: Question[];
};

function standardQuestions(support: TopicSupport, count: number, seed: number): Question[] {
  if (count === 0 || support.mode === "okuma") return [];
  const rng = seededRandom(seed);
  const seen = new Set<string>();
  if (support.source === "dort-islem" && support.op)
    return Array.from({ length: count }, () => generateMath(rng, support.op!, STANDARD_OP_LEVEL, seen));
  if (support.source === "banka") {
    const subject = support.subject === "fen" ? "fen" : "turkce";
    const pool = QUESTION_BANK[subject].filter((q) => q.skill === support.skill);
    const list = [...pool];
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list.slice(0, count);
  }
  const generate = choiceGenerators[support.skill];
  if (!generate) return [];
  return Array.from({ length: count }, () => {
    for (let attempt = 0; ; attempt++) {
      const q = generate(Math.floor(rng() * 2 ** 32));
      if (seen.has(q.text) && attempt < 500) continue;
      seen.add(q.text);
      return q;
    }
  });
}

/**
 * Programın bir gününü kurar. `levels` verilmezse (öğretmen önizlemesi) standart sorular döner;
 * telefon her zaman öğrencinin seviye kaydını verir (boş kayıt = yeni öğrenci, kolaydan başlar).
 */
export function buildWeeklyDay(p: WeeklyPacket, dayIndex: number, levels?: StudentLevels | null): WeeklyDayPlan {
  const day = p.days[dayIndex];
  if (!day) throw new RangeError(`Programda ${dayIndex + 1}. gün yok.`);
  const topic = findTopic(day.topic);
  const support = topicSupport(day.topic);
  if (!topic || !support) throw new RangeError(`Konu ${day.topic} cihazda yok.`);
  const slots = standardQuestions(support, day.questions, deriveDaySeed(p, dayIndex));
  const questions = levels ? personalizePlan(slots, levels) : slots;
  return { dayIndex, date: weeklyDayDate(p, dayIndex), topic, support, mode: slots.length ? "soru" : "okuma", slots, questions };
}

/** Programın bütün günleri */
export function buildWeeklyProgram(p: WeeklyPacket, levels?: StudentLevels | null): WeeklyDayPlan[] {
  return p.days.map((_, i) => buildWeeklyDay(p, i, levels));
}

// ---- Cihazdaki kayıt ----

export type WeeklyProgram = {
  /** "kanal:yayınNo" */
  id: string;
  /** Alınan paket metni (aynı yayın tekrar gelirse karşılaştırılır) */
  raw: string;
  packet: WeeklyPacket;
  receivedAt: number;
  /** "gün:soru" → ilk cevap doğru muydu. Yalnızca ilk cevap yazılır. */
  answers: Record<string, boolean>;
  /** Okunduğu işaretlenen günler (konu anlatımı) */
  readDays: number[];
};

export type WeeklyStore = { programs: Record<string, WeeklyProgram> };

export type ReceiveResult =
  | { status: "yeni" | "tekrar"; store: WeeklyStore; program: WeeklyProgram }
  /** Aynı kanal ve yayın numarasıyla farklı program geldi: eski ilerleme korunur, yeni paket alınmaz. */
  | { status: "cakisma"; store: WeeklyStore; program: WeeklyProgram; message: string }
  | { status: "red"; store: WeeklyStore; reason: string; message: string };

export function emptyWeeklyStore(): WeeklyStore {
  return { programs: {} };
}

export const weeklyProgramId = (p: WeeklyPacket) => `${p.channel}:${p.broadcastId}`;

/**
 * Sesten gelen metni işler. Yalnızca dinlenen kanalın W paketleri alınır.
 * Aynı paket ikinci kez gelirse kayıt aynen döner (ilerleme sıfırlanmaz).
 */
export function receiveWeekly(store: WeeklyStore, raw: string, channel: number, now: number = Date.now()): ReceiveResult {
  const decoded = decodeWeekly(raw);
  if (!decoded.ok) return { status: "red", store, reason: decoded.reason, message: decoded.message };
  const packet = decoded.packet;
  if (packet.channel !== channel) return { status: "red", store, reason: "kanal", message: "Bu paket başka bir kanal için." };
  const id = weeklyProgramId(packet);
  const canonical = encodeWeekly(packet);
  const old = store.programs[id];
  if (old) {
    if (old.raw === canonical) return { status: "tekrar", store, program: old };
    return { status: "cakisma", store, program: old, message: "Bu yayın numarasıyla farklı bir program zaten kayıtlı. Önceki ilerleme korundu." };
  }
  const program: WeeklyProgram = { id, raw: canonical, packet, receivedAt: now, answers: {}, readDays: [] };
  return { status: "yeni", store: { programs: { ...store.programs, [id]: program } }, program };
}

/** Bir sorunun ilk cevabını yazar. Aynı soru ikinci kez gelirse kayıt değişmez. */
export function recordWeeklyAnswer(store: WeeklyStore, programId: string, dayIndex: number, questionIndex: number, correct: boolean): WeeklyStore {
  const program = store.programs[programId];
  const key = `${dayIndex}:${questionIndex}`;
  if (!program || key in program.answers) return store;
  return { programs: { ...store.programs, [programId]: { ...program, answers: { ...program.answers, [key]: correct } } } };
}

/** Konu anlatımının okunduğunu işaretler (okuma dersleri için ilerleme). */
export function markWeeklyRead(store: WeeklyStore, programId: string, dayIndex: number): WeeklyStore {
  const program = store.programs[programId];
  if (!program || program.readDays.includes(dayIndex)) return store;
  return { programs: { ...store.programs, [programId]: { ...program, readDays: [...program.readDays, dayIndex].sort((a, b) => a - b) } } };
}

/** Günün durumu: kaç soru cevaplandı, kaçı doğru, gün bitti mi */
export function weeklyDayStatus(program: WeeklyProgram, dayIndex: number) {
  const total = program.packet.days[dayIndex]?.questions ?? 0;
  let answered = 0;
  let correct = 0;
  for (let i = 0; i < total; i++) {
    const a = program.answers[`${dayIndex}:${i}`];
    if (a === undefined) continue;
    answered++;
    if (a) correct++;
  }
  const read = program.readDays.includes(dayIndex);
  return { total, answered, correct, read, done: total > 0 ? answered === total : read };
}

/** adaptive.ts recordAnswer için anahtar: aynı cevap seviye kaydında iki kez sayılmaz. */
export function weeklyAttemptKey(programId: string, dayIndex: number, questionIndex: number, q: Question): string {
  return `W|${programId}|${dayIndex}|${questionIndex}|${q.id}`;
}

/** localStorage'dan okunan kaydı doğrular. Bozuk ya da geçersiz programlar atlanır, uygulama çökmez. */
export function normalizeWeeklyStore(v: unknown): WeeklyStore {
  const programs: Record<string, WeeklyProgram> = {};
  const raw = (v as { programs?: unknown } | null)?.programs;
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    for (const item of Object.values(raw as Record<string, unknown>)) {
      const p = item as Partial<WeeklyProgram> | null;
      if (!p || typeof p.raw !== "string") continue;
      const decoded = decodeWeekly(p.raw);
      if (!decoded.ok) continue;
      const id = weeklyProgramId(decoded.packet);
      const answers: Record<string, boolean> = {};
      if (p.answers && typeof p.answers === "object")
        for (const [k, a] of Object.entries(p.answers)) if (/^\d+:\d+$/.test(k) && typeof a === "boolean") answers[k] = a;
      const readDays = Array.isArray(p.readDays) ? p.readDays.filter((d): d is number => Number.isInteger(d) && d >= 0 && d < decoded.packet.days.length) : [];
      programs[id] = { id, raw: p.raw.trim(), packet: decoded.packet, receivedAt: Number.isFinite(p.receivedAt) ? p.receivedAt! : 0, answers, readDays };
    }
  }
  return { programs };
}
