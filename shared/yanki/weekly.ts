/**
 * YANKI haftalık program paketi (W). Tek ses yayınıyla 1, 3, 5 ya da 7 günlük program gönderir.
 * Yalnızca kimlikler taşınır (konu numarası, günlük soru sayısı, tohum). Konu anlatımı, soru bankası ve
 * soru üreteçleri öğrencinin cihazındadır. Öğrenciden öğretmene veri dönmez.
 *
 * Biçim, Y2 kısa paketle (protocol.ts) aynı yöntemle yazılır: karışık tabanlı tek sayı, CRC-8, sürüm hanesi, Z85 alfabesi.
 *   değer = ((veri * 256) + crc8("W1:" + veri)) * 4 + 3        (Y2'de sürüm hanesi 2; ikisi asla karışmaz)
 *   veri, en az anlamlı alandan başlayarak: içerik sürümü (8), kanal (256), yayın no (65536), başlangıç günü (4096,
 *   2026-01-01'den gün sayısı), gün sayısı (4: 1/3/5/7), tohum (65536), sonra her gün için konu (128) ve soru sayısı (4: 0/5/10/15).
 * Uzunluk gün sayısına göre sabittir: 1 gün 12, 3 gün 15, 5 gün 18, 7 gün 21 karakter (ggwave sınırı 140).
 * Eski uygulama (yalnızca decodePacket) W paketini "farklı sürüm" diye reddeder; G, T, D ve Y1/Y2 değişmedi.
 */
import { crc8, decodePacket, type DecodeResult } from "./protocol";
import { QUESTION_COUNTS, SUPPORTED_CONTENT_VERSIONS, validateWeeklyDay, WEEKLY_CONTENT_VERSION } from "./seed/weekly-support";

export type WeeklyDay = { topic: number; questions: number };

export type WeeklyPacket = {
  /** İçerik sürümü (1–7). Cihazda yoksa paket reddedilir. */
  contentVersion: number;
  channel: number;
  /** Kanal içinde yayını ayırt eden benzersiz numara (0–65535) */
  broadcastId: number;
  /** Programın ilk günü, "YYYY-MM-DD" (2026-01-01 ile 2037-03-19 arası) */
  startDate: string;
  /** Soru üretim tohumu (0–65535). Her gün için ayrı tohum bundan türetilir. */
  seed: number;
  /** 1, 3, 5 ya da 7 gün */
  days: WeeklyDay[];
};

export type WeeklyDecodeResult =
  | { ok: true; packet: WeeklyPacket }
  | { ok: false; reason: "bicim" | "surum" | "saglama" | "icerik-surumu" | "parametre" | "icerik"; message: string };

export const WEEKLY_PROTOCOL = "W1";
export const WEEKLY_LENGTHS = [1, 3, 5, 7] as const;

// protocol.ts'teki Z85 alfabesinin aynısı (orada dışa açık değil, ortak dosyaya dokunmamak için kopyalandı)
const ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ.-:+=^!/*?&<>()[]{}@%$#";
const BASE = BigInt(ALPHABET.length);
const BYTE = BigInt(256);
const VERSION_RADIX = BigInt(4);
const VERSION_DIGIT = BigInt(3); // W. Y2 = 2

const R = { content: 8, channel: 256, id: 65536, start: 4096, length: 4, seed: 65536, topic: 128, count: 4 } as const;
const EPOCH = Date.UTC(2026, 0, 1);
const DAY_MS = 86_400_000;

/** n günlük paketin karakter sayısı: en büyük değerin sığdığı en kısa uzunluk. */
function charsFor(days: number): number {
  const header = BigInt(R.content * R.channel * R.id) * BigInt(R.start * R.length) * BigInt(R.seed);
  const max = header * BigInt(R.topic * R.count) ** BigInt(days) * BYTE * VERSION_RADIX; // bu değerden küçük her şey sığmalı
  let chars = 1;
  while (BASE ** BigInt(chars) < max) chars++;
  return chars;
}

/** Gün sayısı → paket karakter sayısı (12, 15, 18, 21) */
export const WEEKLY_CHARS: Readonly<Record<number, number>> = Object.fromEntries(WEEKLY_LENGTHS.map((n) => [n, charsFor(n)]));
export const MAX_WEEKLY_CHARS = WEEKLY_CHARS[7];
const DAYS_BY_CHARS = new Map(WEEKLY_LENGTHS.map((n) => [WEEKLY_CHARS[n], n]));

// ---- Tarih ----

/** "YYYY-MM-DD" → 2026-01-01'den gün sayısı. Takvimde olmayan (2026-02-30) ya da aralık dışı tarih null döner. */
export function dateToDayNumber(date: string): number | null {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const [y, m, d] = date.split("-").map(Number);
  const t = Date.UTC(y, m - 1, d);
  if (new Date(t).toISOString().slice(0, 10) !== date) return null;
  const n = Math.round((t - EPOCH) / DAY_MS);
  return n >= 0 && n < R.start ? n : null;
}

export function dayNumberToDate(n: number): string {
  return new Date(EPOCH + n * DAY_MS).toISOString().slice(0, 10);
}

/** Programın i. gününün tarihi */
export function weeklyDayDate(p: WeeklyPacket, dayIndex: number): string {
  return dayNumberToDate((dateToDayNumber(p.startDate) ?? 0) + dayIndex);
}

/**
 * Verilen tarih programın kaçıncı günü (0'dan)? Program dışındaysa null.
 * Cihaz saati afette yanlış olabilir: arayüz bunu yalnızca öneri için kullanmalı, günleri kilitlememeli.
 */
export function weeklyDayIndex(p: WeeklyPacket, today: string): number | null {
  const start = dateToDayNumber(p.startDate);
  const now = dateToDayNumber(today);
  if (start === null || now === null) return null;
  const i = now - start;
  return i >= 0 && i < p.days.length ? i : null;
}

// ---- Doğrulama ----

const isInt = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;

/** Yalnızca biçim kuralları (alan aralıkları), cihazdaki içeriğe bakmaz. Hata mesajı döner, uygunsa null. */
export function validateWeeklyShape(p: WeeklyPacket): string | null {
  if (!p || typeof p !== "object") return "Program boş.";
  if (!isInt(p.contentVersion, 1, R.content - 1)) return `İçerik sürümü 1–${R.content - 1} arasında olmalı.`;
  if (!isInt(p.channel, 0, 255)) return "Kanal 0–255 arasında olmalı.";
  if (!isInt(p.broadcastId, 0, R.id - 1)) return `Yayın numarası 0–${R.id - 1} arasında olmalı.`;
  if (dateToDayNumber(p.startDate) === null)
    return `Başlangıç tarihi geçerli bir takvim günü olmalı (${dayNumberToDate(0)} ile ${dayNumberToDate(R.start - 1)} arası).`;
  if (!isInt(p.seed, 0, R.seed - 1)) return `Tohum 0–${R.seed - 1} arasında olmalı.`;
  if (!Array.isArray(p.days) || !(WEEKLY_LENGTHS as readonly number[]).includes(p.days.length))
    return "Program 1, 3, 5 ya da 7 gün olmalı.";
  for (const [i, day] of p.days.entries()) {
    if (!day || !isInt(day.topic, 1, R.topic - 1)) return `${i + 1}. gün: konu kimliği 1–${R.topic - 1} arasında olmalı.`;
    if (!(QUESTION_COUNTS as readonly number[]).includes(day.questions))
      return `${i + 1}. gün: soru sayısı ${QUESTION_COUNTS.join(", ")} olmalı.`;
  }
  return null;
}

/** Biçim + cihazdaki içerik: sürüm biliniyor mu, konu var mı, soru sayısı konunun kapasitesine uyuyor mu. */
export function validateWeekly(p: WeeklyPacket): string | null {
  const shape = validateWeeklyShape(p);
  if (shape) return shape;
  if (!SUPPORTED_CONTENT_VERSIONS.includes(p.contentVersion))
    return `İçerik sürümü ${p.contentVersion} bu cihazda yok. Uygulamayı güncelleyin.`;
  for (const [i, day] of p.days.entries()) {
    const error = validateWeeklyDay(day.topic, day.questions);
    if (error) return `${i + 1}. gün: ${error}`;
  }
  return null;
}

// ---- Kodlama ----

/** Alan aralıklarını denetleyip paketi yazar, içeriğe bakmaz. Testler ve ileri sürüm denemeleri için. */
export function packWeekly(p: WeeklyPacket): string {
  const error = validateWeeklyShape(p);
  if (error) throw new RangeError(error);
  let data = BigInt(0);
  for (let i = p.days.length - 1; i >= 0; i--) {
    data = data * BigInt(R.count) + BigInt(QUESTION_COUNTS.indexOf(p.days[i].questions as 0));
    data = data * BigInt(R.topic) + BigInt(p.days[i].topic);
  }
  data = data * BigInt(R.seed) + BigInt(p.seed);
  data = data * BigInt(R.length) + BigInt(WEEKLY_LENGTHS.indexOf(p.days.length as 1));
  data = data * BigInt(R.start) + BigInt(dateToDayNumber(p.startDate)!);
  data = data * BigInt(R.id) + BigInt(p.broadcastId);
  data = data * BigInt(R.channel) + BigInt(p.channel);
  data = data * BigInt(R.content) + BigInt(p.contentVersion);
  let value = (data * BYTE + BigInt(weeklyCrc(data))) * VERSION_RADIX + VERSION_DIGIT;
  const chars = WEEKLY_CHARS[p.days.length];
  let out = "";
  for (let i = 0; i < chars; i++) {
    out = ALPHABET[Number(value % BASE)] + out;
    value /= BASE;
  }
  if (value !== BigInt(0)) throw new Error("Paket ayrılan uzunluğa sığmadı."); // aralıklar büyütülürse uyarır
  return out;
}

/** Öğretmen paneli bunu yayınlar: biçim ve cihaz içeriğiyle doğrular, geçersiz seçimde hata fırlatır. */
export function encodeWeekly(p: WeeklyPacket): string {
  const error = validateWeekly(p);
  if (error) throw new RangeError(error);
  return packWeekly(p);
}

function weeklyCrc(data: bigint): number {
  return crc8(`${WEEKLY_PROTOCOL}:${data.toString(36)}`);
}

const fail = (reason: Extract<WeeklyDecodeResult, { ok: false }>["reason"], message: string): WeeklyDecodeResult => ({ ok: false, reason, message });
const BAD_FORMAT = "Paket biçimi tanınmadı.";

/** Metin W paketi mi? (uzunluk, alfabe ve sürüm hanesi). Sağlamaya bakmaz. */
export function isWeeklyText(raw: string): boolean {
  const text = raw.trim();
  if (!DAYS_BY_CHARS.has(text.length)) return false;
  const value = toValue(text);
  return value !== null && value % VERSION_RADIX === VERSION_DIGIT;
}

function toValue(text: string): bigint | null {
  let value = BigInt(0);
  for (const ch of text) {
    const digit = ALPHABET.indexOf(ch);
    if (digit < 0) return null;
    value = value * BASE + BigInt(digit);
  }
  return value;
}

/** W paketini çözer. Bozuk, eksik, aralık dışı, bilinmeyen içerik sürümlü ve cihazda olmayan konulu paketleri reddeder. */
export function decodeWeekly(raw: string): WeeklyDecodeResult {
  if (typeof raw !== "string") return fail("bicim", BAD_FORMAT);
  const text = raw.trim();
  const dayCount = DAYS_BY_CHARS.get(text.length);
  if (dayCount === undefined) return fail("bicim", BAD_FORMAT);
  let value = toValue(text);
  if (value === null) return fail("bicim", BAD_FORMAT);
  if (value % VERSION_RADIX !== VERSION_DIGIT) return fail("surum", "Bu bir haftalık program paketi değil.");
  value /= VERSION_RADIX;
  const checksum = Number(value % BYTE);
  let data = value / BYTE;
  if (checksum !== weeklyCrc(data)) return fail("saglama", "Paket bozuk geldi, tekrar dinleniyor.");
  const take = (radix: number) => {
    const v = Number(data % BigInt(radix));
    data /= BigInt(radix);
    return v;
  };
  const contentVersion = take(R.content);
  const channel = take(R.channel);
  const broadcastId = take(R.id);
  const startDay = take(R.start);
  const length = WEEKLY_LENGTHS[take(R.length)];
  const seed = take(R.seed);
  if (length !== dayCount) return fail("bicim", BAD_FORMAT); // uzunluk alanı ile karakter sayısı uyuşmalı
  const days: WeeklyDay[] = [];
  for (let i = 0; i < length; i++) {
    const topic = take(R.topic);
    days.push({ topic, questions: QUESTION_COUNTS[take(R.count)] });
  }
  if (data !== BigInt(0)) return fail("bicim", BAD_FORMAT);
  const packet: WeeklyPacket = { contentVersion, channel, broadcastId, startDate: dayNumberToDate(startDay), seed, days };
  const shape = validateWeeklyShape(packet);
  if (shape) return fail("parametre", shape);
  if (!SUPPORTED_CONTENT_VERSIONS.includes(contentVersion))
    return fail("icerik-surumu", "Bu program daha yeni bir içerik sürümü istiyor. Uygulamayı güncelleyin.");
  const content = validateWeekly(packet);
  if (content) return fail("icerik", content);
  return { ok: true, packet };
}

/** Herhangi bir YANKI yayınını çözer: W ise haftalık program, değilse G/T/D (decodePacket). */
export type BroadcastResult =
  | { kind: "weekly"; result: WeeklyDecodeResult }
  | { kind: "daily"; result: DecodeResult };

export function decodeBroadcast(raw: string): BroadcastResult {
  return isWeeklyText(raw) ? { kind: "weekly", result: decodeWeekly(raw) } : { kind: "daily", result: decodePacket(raw) };
}

/** Öğretmen paneli için varsayılan alanlarla program kurar (içerik sürümü cihazdakiyle aynı). */
export function createWeeklyPacket(input: Omit<WeeklyPacket, "contentVersion"> & { contentVersion?: number }): WeeklyPacket {
  const packet: WeeklyPacket = { contentVersion: WEEKLY_CONTENT_VERSION, ...input, days: input.days.map((d) => ({ ...d })) };
  const error = validateWeekly(packet);
  if (error) throw new RangeError(error);
  return packet;
}
