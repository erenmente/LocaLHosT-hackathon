/**
 * Cihazdaki kayıt (A6): kanal, son paket, ilerleme, kazanım seviyeleri, yarım kalan oturum, demo profili.
 * localStorage anahtarı "yanki:v1". localStorage yoksa (Node testleri) bellek içi yedek kullanılır.
 * Bozuk JSON ya da eksik/yanlış tipte alan varsayılan değerle doldurulur; uygulama asla çökmez.
 * Seviyeler (levels) sonradan eklendi: eski kayıtta yoksa boş başlar, ilerleme ve diğer alanlar korunur.
 */
import { emptyLevels, normalizeLevels } from "@shared/yanki/seed";
import type { Progress, StudentLevels } from "@shared/yanki/seed";
import type { SessionState } from "./session";

export type SavedState = {
  channel: number | null;
  lastPacketRaw: string | null;
  lastPacketDate: string | null;
  progress: Progress;
  /** Kazanım başına öğrenci seviyesi (uyarlanabilir zorluk). Yalnızca cihazda, ses paketine girmez. */
  levels: StudentLevels;
  session: SessionState | null;
  profileId: string | null;
  seenPackets: string[];
  /** Ders (T) paketi gelince yarım kalan günlük plan burada bekler; ders bitince ona dönülür. */
  pausedSession: SessionState | null;
};

const KEY = "yanki:v1";
const MAX_SEEN = 50;

type KeyValueStore = { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void };

const memory = new Map<string, string>();
const memoryStore: KeyValueStore = {
  getItem: (k) => memory.get(k) ?? null,
  setItem: (k, v) => void memory.set(k, v),
  removeItem: (k) => void memory.delete(k),
};

/** Her çağrıda yeniden bakılır: testler globalThis.localStorage'ı sonradan tanımlayabilir. */
function store(): KeyValueStore {
  try {
    const ls = (globalThis as { localStorage?: KeyValueStore }).localStorage;
    if (ls && typeof ls.getItem === "function") return ls;
  } catch {
    // Bazı ortamlarda localStorage erişimi hata fırlatır (gizli mod vb.)
  }
  return memoryStore;
}

function defaults(): SavedState {
  return {
    channel: null,
    lastPacketRaw: null,
    lastPacketDate: null,
    progress: {},
    levels: emptyLevels(),
    session: null,
    profileId: null,
    seenPackets: [],
    pausedSession: null,
  };
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const strOrNull = (v: unknown) => (typeof v === "string" ? v : null);

function cleanProgress(v: unknown): Progress {
  if (!isObject(v)) return {};
  const out: Progress = {};
  for (const [skill, p] of Object.entries(v)) {
    if (isObject(p) && Number.isFinite(p.correct) && Number.isFinite(p.total))
      out[skill] = { correct: p.correct as number, total: p.total as number };
  }
  return out;
}

const PHASES = new Set(["soru", "ipucu", "ara-soru", "bitti"]);
const SUBJECTS = new Set(["mat", "turkce", "fen"]);

/** Soru ekranın çökmeden çizebileceği biçimde mi? (eski sürümün kaydı ya da elle bozulmuş veri) */
function isQuestion(q: unknown): boolean {
  return (
    isObject(q) &&
    typeof q.id === "string" &&
    typeof q.text === "string" &&
    typeof q.answer === "string" &&
    typeof q.subject === "string" &&
    SUBJECTS.has(q.subject) &&
    (q.choices === undefined || (Array.isArray(q.choices) && q.choices.every((c) => typeof c === "string")))
  );
}

export function cleanSession(v: unknown): SessionState | null {
  if (!isObject(v)) return null;
  const ok =
    typeof v.packetRaw === "string" &&
    Array.isArray(v.questions) &&
    v.questions.every(isQuestion) &&
    Number.isInteger(v.index) &&
    (v.index as number) >= 0 &&
    (v.index as number) <= v.questions.length &&
    typeof v.phase === "string" &&
    PHASES.has(v.phase) &&
    // bitmemiş oturumda gösterilecek bir soru olmalı (yoksa boş ekran kalır)
    (v.phase === "bitti" || (v.index as number) < v.questions.length) &&
    (v.stepQuestion == null || isQuestion(v.stepQuestion)) &&
    Array.isArray(v.results);
  if (!ok) return null;
  // Standart yuvalar bozuksa yalnızca onlar atılır: oturum sürer, seviye değişince sorular değişmez
  const slotsOk = Array.isArray(v.slots) && v.slots.length === (v.questions as unknown[]).length && v.slots.every(isQuestion);
  if (slotsOk) return v as unknown as SessionState;
  const rest: Record<string, unknown> = { ...v };
  delete rest.slots;
  return rest as unknown as SessionState;
}

const lastSeen = (list: string[]) => list.slice(-MAX_SEEN);

export function loadState(): SavedState {
  let data: unknown;
  try {
    const text = store().getItem(KEY);
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  const base = defaults();
  if (!isObject(data)) return base;
  return {
    channel: Number.isInteger(data.channel) ? (data.channel as number) : null,
    lastPacketRaw: strOrNull(data.lastPacketRaw),
    lastPacketDate: strOrNull(data.lastPacketDate),
    progress: cleanProgress(data.progress),
    levels: normalizeLevels(data.levels),
    session: cleanSession(data.session),
    profileId: strOrNull(data.profileId),
    seenPackets: Array.isArray(data.seenPackets)
      ? lastSeen(data.seenPackets.filter((x): x is string => typeof x === "string"))
      : base.seenPackets,
    pausedSession: cleanSession(data.pausedSession),
  };
}

export function saveState(s: SavedState): void {
  try {
    store().setItem(KEY, JSON.stringify({ ...s, seenPackets: lastSeen(s.seenPackets) }));
  } catch {
    // Depolama dolu ya da kapalı: oturum bellekte sürer, kayıt atlanır
  }
}

export function resetState(): void {
  try {
    store().removeItem(KEY);
  } catch {
    // yok say
  }
}
