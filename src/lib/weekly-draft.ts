/**
 * Öğretmen panelindeki haftalık program (W paketi) için taslak ve yayın numarası kuralları.
 * Saf fonksiyonlar: arayüz (src/app/ogretmen/weekly-studio.tsx) ve testler (weekly-draft.test.mjs) kullanır.
 * Protokol ve konu desteği core'dan gelir (shared/yanki/weekly.ts, shared/yanki/seed/weekly-support.ts); burada yeniden yazılmaz.
 */
import { TOPICS, type Topic } from "@shared/yanki/topics/index";
import { topicSupport, WEEKLY_CONTENT_VERSION } from "@shared/yanki/seed/weekly-support";
import {
  createWeeklyPacket,
  dateToDayNumber,
  dayNumberToDate,
  encodeWeekly,
  validateWeekly,
  WEEKLY_LENGTHS,
  type WeeklyDay,
  type WeeklyPacket,
} from "@shared/yanki/weekly";

export type ProgramLength = (typeof WEEKLY_LENGTHS)[number];
export type SubjectKey = Topic["subject"];

export const SUBJECT_LABELS: Record<SubjectKey, string> = { mat: "Matematik", turkce: "Türkçe", fen: "Fen Bilimleri" };
export const SUBJECT_KEYS: SubjectKey[] = ["mat", "turkce", "fen"];

/** Varsayılan yayın tekrarı ve seçilebilen tekrarlar */
export const DEFAULT_REPEAT = 3;
export const REPEAT_OPTIONS = [1, 2, 3, 4, 5] as const;
const MAX_LENGTH = WEEKLY_LENGTHS[WEEKLY_LENGTHS.length - 1];
const ID_RANGE = 65536; // W paketindeki yayın numarası alanı (0–65535)
const SEED_RANGE = 65536;

export type WeeklyDraft = {
  channel: number;
  startDate: string;
  length: ProgramLength;
  /** Soru üretim tohumu: taslakla birlikte saklanır, aynı taslak hep aynı soruları üretir */
  seed: number;
  repeat: number;
  /** Her zaman 7 gün tutulur; program kısaltılıp uzatılınca öğretmenin seçimleri kaybolmaz */
  days: WeeklyDay[];
};

const DAY_NAMES = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];

/** "YYYY-MM-DD" → Türkçe gün adı. Saat diliminden bağımsız (UTC takvim günü). */
export function turkishDayName(date: string): string {
  return DAY_NAMES[new Date(`${date}T00:00:00Z`).getUTCDay()] ?? "";
}

/** Başlangıçtan i gün sonraki tarih */
export function addDays(date: string, i: number): string {
  const n = dateToDayNumber(date);
  if (n !== null) return dayNumberToDate(n + i);
  const t = new Date(`${date}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + i);
  return t.toISOString().slice(0, 10);
}

/** Protokolün kabul ettiği başlangıç tarihi aralığı */
export const MIN_START = dayNumberToDate(0);
export const MAX_START = dayNumberToDate(4095);

/** Konunun seçilebilir soru sayıları (0 hariç). Boşsa konu yalnızca anlatımdır. Değerler core'dan gelir. */
export function questionOptions(topicNo: number): number[] {
  return (topicSupport(topicNo)?.allowedCounts ?? []).filter((n) => n > 0);
}

export function isReadingOnly(topicNo: number): boolean {
  return questionOptions(topicNo).length === 0;
}

/** Konu değişince soru sayısını konunun desteğine uydurur: geçerliyse korur, değilse en küçük desteklenen değer ya da 0. */
export function fitQuestions(topicNo: number, questions: number): number {
  const options = questionOptions(topicNo);
  if (options.length === 0) return 0;
  return options.includes(questions) ? questions : options[0];
}

export function topicsOf(subject: SubjectKey): Topic[] {
  return TOPICS.filter((t) => t.subject === subject);
}

export function findTopicSafe(no: number): Topic {
  return TOPICS.find((t) => t.no === no) ?? TOPICS[0];
}

const randomSeed = () => Math.floor(Math.random() * SEED_RANGE);

/** İlk açılışta önerilen taslak: matematik, Türkçe, fen sırayla dönen ilk soru destekli konular. */
export function defaultDraft(today: string, channel = 7, seed = randomSeed()): WeeklyDraft {
  const firstQuestionTopic = (s: SubjectKey) => topicsOf(s).find((t) => !isReadingOnly(t.no)) ?? topicsOf(s)[0];
  const order = SUBJECT_KEYS.map(firstQuestionTopic);
  const days = Array.from({ length: MAX_LENGTH }, (_, i) => {
    const topic = order[i % order.length].no;
    return { topic, questions: fitQuestions(topic, 10) };
  });
  const start = dateToDayNumber(today) === null ? MIN_START : today;
  return { channel, startDate: start, length: 5, seed, repeat: DEFAULT_REPEAT, days };
}

const isInt = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;

/** localStorage'dan gelen değeri güvenle taslağa çevirir; bozuk alanlar varsayılanla doldurulur. */
export function normalizeDraft(raw: unknown, fallback: WeeklyDraft): WeeklyDraft {
  if (!raw || typeof raw !== "object") return fallback;
  const r = raw as Partial<WeeklyDraft>;
  const days = fallback.days.map((d, i) => {
    const day = Array.isArray(r.days) ? r.days[i] : undefined;
    const topic = day && topicSupport(day.topic) ? day.topic : d.topic;
    return { topic, questions: fitQuestions(topic, day?.questions ?? d.questions) };
  });
  return {
    channel: isInt(r.channel, 0, 255) ? r.channel : fallback.channel,
    startDate: typeof r.startDate === "string" && dateToDayNumber(r.startDate) !== null ? r.startDate : fallback.startDate,
    length: (WEEKLY_LENGTHS as readonly number[]).includes(r.length as number) ? (r.length as ProgramLength) : fallback.length,
    seed: isInt(r.seed, 0, SEED_RANGE - 1) ? r.seed : fallback.seed,
    repeat: isInt(r.repeat, 1, 5) ? r.repeat : fallback.repeat,
    days,
  };
}

/** Yayınlanacak günler */
export function activeDays(draft: WeeklyDraft): WeeklyDay[] {
  return draft.days.slice(0, draft.length);
}

/** Paket içeriğini belirleyen alanlar. Yayın numarası ve tekrar sayısı hariç: bunlar aynıysa program aynıdır. */
export function programKey(draft: WeeklyDraft): string {
  return JSON.stringify([draft.channel, draft.startDate, draft.seed, activeDays(draft).map((d) => [d.topic, d.questions])]);
}

/** Taslak geçerli mi? Core doğrulaması (validateWeekly) kullanılır. Hata mesajı ya da null. */
export function draftError(draft: WeeklyDraft): string | null {
  return validateWeekly(toPacketInput(draft, 0));
}

function toPacketInput(draft: WeeklyDraft, broadcastId: number): WeeklyPacket {
  return { contentVersion: WEEKLY_CONTENT_VERSION, channel: draft.channel, broadcastId, startDate: draft.startDate, seed: draft.seed, days: activeDays(draft) };
}

/** Taslak + yayın numarası → paket ve metni. Geçersiz taslakta hata fırlatır (core). */
export function buildPacket(draft: WeeklyDraft, broadcastId: number): { packet: WeeklyPacket; text: string } {
  const packet = createWeeklyPacket({ channel: draft.channel, broadcastId, startDate: draft.startDate, seed: draft.seed, days: activeDays(draft) });
  return { packet, text: encodeWeekly(packet) };
}

// ---- Yayın numarası ----

/** Sayfa yenilense de saklanan yayın durumu */
export type BroadcastState = {
  /** Son verilen yayın numarası (yoksa null) */
  lastId: number | null;
  /** Son yayınlanan program: aynı program tekrar yayınlanırsa aynı numara ve aynı paket kullanılır */
  sent: { key: string; id: number; text: string } | null;
};

export const EMPTY_BROADCAST: BroadcastState = { lastId: null, sent: null };

/** Bu program yayınlanırsa hangi numarayı alır? Aynı programın tekrarı → aynı numara; yeni program → bir sonraki numara. */
export function broadcastIdFor(state: BroadcastState, key: string, firstId: number): { id: number; repeat: boolean } {
  if (state.sent && state.sent.key === key) return { id: state.sent.id, repeat: true };
  const id = state.lastId === null ? firstId % ID_RANGE : (state.lastId + 1) % ID_RANGE;
  return { id, repeat: false };
}

/** Yayından sonra durumu günceller */
export function commitBroadcast(state: BroadcastState, key: string, id: number, text: string): BroadcastState {
  if (state.sent && state.sent.key === key && state.sent.id === id) return state;
  return { lastId: id, sent: { key, id, text } };
}

export function normalizeBroadcast(raw: unknown): BroadcastState {
  if (!raw || typeof raw !== "object") return EMPTY_BROADCAST;
  const r = raw as Partial<BroadcastState>;
  const lastId = isInt(r.lastId, 0, ID_RANGE - 1) ? r.lastId : null;
  const s = r.sent;
  const sent =
    s && typeof s.key === "string" && isInt(s.id, 0, ID_RANGE - 1) && typeof s.text === "string" ? { key: s.key, id: s.id, text: s.text } : null;
  return { lastId: lastId ?? sent?.id ?? null, sent };
}

/** Kayıt silinmiş bir tarayıcıda eski numaralarla çakışmamak için ilk numara saatten türetilir. */
export function initialBroadcastId(now = Date.now()): number {
  return Math.floor(now / 60_000) % ID_RANGE;
}

// ---- Özet ----

export function totalQuestions(draft: WeeklyDraft): number {
  return activeDays(draft).reduce((sum, d) => sum + d.questions, 0);
}

/** 16 bit mono WAV boyutundan süre (saniye) */
export function wavSeconds(bytes: number, sampleRate = 48000): number {
  return Math.max(0, bytes - 44) / 2 / sampleRate;
}

/** Tarihi "20 Aralık 2026 Pazar" biçiminde yazar */
export function formatTurkishDate(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const months = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
  return `${d} ${months[m - 1]} ${y} ${turkishDayName(date)}`;
}
