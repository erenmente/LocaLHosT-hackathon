/**
 * Haftalık program (W paketi) için cihazdaki kayıt ve ders akışı. Saf fonksiyonlar: girdiyi değiştirmez, yeni nesne döner.
 * Paket çözme, soru üretimi ve ilerleme kuralları ortak altyapıdan gelir (@shared/yanki/seed/weekly):
 * receiveWeekly, buildWeeklyDay, recordWeeklyAnswer, markWeeklyRead, weeklyDayStatus. Burada yalnızca uygulamaya özgü kısım var:
 * - Alınan paketler cihaz düzeyinde saklanır (packets). Her öğrenci profilinin ilerlemesi, yarım dersleri ve
 *   seçili programı ayrıdır (profiles). Profil değişince program görünür, ilerleme o profilin kendi geçmişidir.
 * - Bir güne başlanınca o günün soruları oturumla birlikte kaydedilir: uygulama kapanıp açılsa da çözülmüş sorular değişmez.
 * - Soru ekranı ve ipucu akışı günlük planla aynıdır (session.ts answer/continueAfterHint).
 * localStorage anahtarı "yanki:haftalik:v1". Eski kayıt ("yanki:v1") hiç değişmez.
 */
import {
  buildWeeklyDay,
  emptyWeeklyStore,
  markWeeklyRead,
  normalizeWeeklyStore,
  receiveWeekly,
  recordWeeklyAnswer,
  weeklyDayStatus,
  weeklyProgramId,
  type Progress,
  type StudentLevels,
  type WeeklyProgram,
  type WeeklyStore,
} from "@shared/yanki/seed";
import { dateToDayNumber, decodeWeekly, weeklyDayIndex } from "@shared/yanki/weekly";
import { answer, continueAfterHint, type SessionState } from "./session";
import { cleanSession } from "./storage";

export const WEEKLY_KEY = "yanki:haftalik:v1";
/** Demo profili seçilmemiş telefonun profil anahtarı */
export const DEFAULT_PROFILE = "varsayilan";

export type DeviceProgram = { raw: string; receivedAt: number };

export type ProfileWeekly = {
  /** Ortak altyapının kaydı: program başına ilk cevaplar ve okunan günler */
  store: WeeklyStore;
  /** "programId|gün" → o günün ders oturumu (sorular sabitlenmiş) */
  sessions: Record<string, SessionState>;
  /** Programım ekranında gösterilen program */
  activeProgramId: string | null;
  /** Son açılan ders (yarım kalırsa açılışta devam edilir) */
  current: { programId: string; dayIndex: number } | null;
};

export type WeeklySaved = {
  /** Cihaza gelen orijinal W paketleri: programId → paket metni */
  packets: Record<string, DeviceProgram>;
  profiles: Record<string, ProfileWeekly>;
};

export const profileKey = (profileId: string | null) => profileId ?? DEFAULT_PROFILE;
export const dayKey = (programId: string, dayIndex: number) => `${programId}|${dayIndex}`;

export function emptyWeekly(): WeeklySaved {
  return { packets: {}, profiles: {} };
}

function emptyProfile(): ProfileWeekly {
  return { store: emptyWeeklyStore(), sessions: {}, activeProgramId: null, current: null };
}

// ---- Kayıt (localStorage) ----

type KeyValueStore = { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void };
const memory = new Map<string, string>();
const memoryStore: KeyValueStore = {
  getItem: (k) => memory.get(k) ?? null,
  setItem: (k, v) => void memory.set(k, v),
  removeItem: (k) => void memory.delete(k),
};

function kv(): KeyValueStore {
  try {
    const ls = (globalThis as { localStorage?: KeyValueStore }).localStorage;
    if (ls && typeof ls.getItem === "function") return ls;
  } catch {
    // localStorage erişimi bazı ortamlarda hata fırlatır
  }
  return memoryStore;
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Okunan veriyi doğrular. Bozuk paket, oturum ya da profil atlanır; uygulama çökmez. */
export function normalizeWeekly(v: unknown): WeeklySaved {
  const out = emptyWeekly();
  if (!isObject(v)) return out;
  if (isObject(v.packets)) {
    for (const item of Object.values(v.packets)) {
      if (!isObject(item) || typeof item.raw !== "string") continue;
      const decoded = decodeWeekly(item.raw);
      if (!decoded.ok) continue;
      const receivedAt = Number.isFinite(item.receivedAt) ? (item.receivedAt as number) : 0;
      out.packets[weeklyProgramId(decoded.packet)] = { raw: item.raw.trim(), receivedAt };
    }
  }
  if (isObject(v.profiles)) {
    for (const [key, p] of Object.entries(v.profiles)) {
      if (!isObject(p)) continue;
      const store = normalizeWeeklyStore(p.store);
      const sessions: Record<string, SessionState> = {};
      if (isObject(p.sessions)) {
        for (const [k, s] of Object.entries(p.sessions)) {
          const m = /^(.+)\|(\d+)$/.exec(k);
          const program = m ? store.programs[m[1]] : undefined;
          const session = cleanSession(s);
          if (program && session && Number(m![2]) < program.packet.days.length) sessions[k] = session;
        }
      }
      const activeProgramId = typeof p.activeProgramId === "string" && store.programs[p.activeProgramId] ? p.activeProgramId : null;
      const c = p.current as { programId?: unknown; dayIndex?: unknown } | null;
      const currentProgram = c && typeof c.programId === "string" ? store.programs[c.programId] : undefined;
      const current =
        currentProgram && Number.isInteger(c!.dayIndex) && (c!.dayIndex as number) >= 0 && (c!.dayIndex as number) < currentProgram.packet.days.length
          ? { programId: currentProgram.id, dayIndex: c!.dayIndex as number }
          : null;
      out.profiles[key] = { store, sessions, activeProgramId, current };
    }
  }
  return out;
}

export function loadWeekly(): WeeklySaved {
  try {
    const text = kv().getItem(WEEKLY_KEY);
    return normalizeWeekly(text ? JSON.parse(text) : null);
  } catch {
    return emptyWeekly();
  }
}

export function saveWeekly(s: WeeklySaved): void {
  try {
    kv().setItem(WEEKLY_KEY, JSON.stringify(s));
  } catch {
    // Depolama dolu ya da kapalı: bellekte sürer
  }
}

// ---- Profil ----

/**
 * Profilin haftalık kaydı. Cihaza gelmiş ama bu profilde henüz olmayan programlar boş ilerlemeyle eklenir
 * (ortak receiveWeekly ile; aynı paket tekrar gelirse kayıt aynen kalır).
 */
export function profileWeekly(saved: WeeklySaved, key: string): ProfileWeekly {
  const base = saved.profiles[key] ?? emptyProfile();
  let store = base.store;
  for (const p of Object.values(saved.packets)) {
    const decoded = decodeWeekly(p.raw);
    if (!decoded.ok) continue;
    const r = receiveWeekly(store, p.raw, decoded.packet.channel, p.receivedAt);
    store = r.store;
  }
  return store === base.store ? base : { ...base, store };
}

function withProfile(saved: WeeklySaved, key: string, pw: ProfileWeekly): WeeklySaved {
  return { ...saved, profiles: { ...saved.profiles, [key]: pw } };
}

/** Programlar, en son alınan önce */
export function listPrograms(pw: ProfileWeekly): WeeklyProgram[] {
  return Object.values(pw.store.programs).sort((a, b) => b.receivedAt - a.receivedAt);
}

/** Gösterilecek program: seçili olan, yoksa en son alınan */
export function activeProgram(pw: ProfileWeekly): WeeklyProgram | null {
  return (pw.activeProgramId && pw.store.programs[pw.activeProgramId]) || listPrograms(pw)[0] || null;
}

export function selectProgram(saved: WeeklySaved, key: string, programId: string): WeeklySaved {
  const pw = profileWeekly(saved, key);
  if (!pw.store.programs[programId]) return saved;
  return withProfile(saved, key, { ...pw, activeProgramId: programId });
}

// ---- Paket alma ----

export type ProgramReceive =
  | { status: "yeni" | "tekrar"; saved: WeeklySaved; program: WeeklyProgram; message: string }
  | { status: "cakisma"; saved: WeeklySaved; program: WeeklyProgram; message: string }
  | { status: "red"; saved: WeeklySaved; reason: string; message: string };

/**
 * Sesten ya da elle gelen W paketini işler. Yeni program eklenir ve seçilir; eski programlar ve ilerlemeleri kalır.
 * Aynı paket tekrar gelirse ilerleme sıfırlanmaz. Aynı yayın numarasıyla farklı program gelirse alınmaz (eski korunur).
 */
export function receiveProgram(saved: WeeklySaved, key: string, text: string, channel: number, now: number = Date.now()): ProgramReceive {
  const pw = profileWeekly(saved, key);
  const r = receiveWeekly(pw.store, text, channel, now);
  if (r.status === "red") return { status: "red", saved, reason: r.reason, message: r.message };
  if (r.status === "cakisma") return { status: "cakisma", saved, program: r.program, message: r.message };
  const id = r.program.id;
  const packets = saved.packets[id] ? saved.packets : { ...saved.packets, [id]: { raw: text.trim(), receivedAt: now } };
  const next = withProfile({ ...saved, packets }, key, { ...pw, store: r.store, activeProgramId: id });
  const days = r.program.packet.days.length;
  const message =
    r.status === "yeni"
      ? `${days} günlük eğitim programı aldın.`
      : "Bu programı zaten almıştın. İlerlemen olduğu gibi duruyor.";
  return { status: r.status, saved: next, program: r.program, message };
}

/** Sesle paylaşılacak metin: yalnızca cihaza gelen orijinal W paketi. Cevaplar, profil ve seviyeler pakete girmez. */
export function shareText(saved: WeeklySaved, programId: string): string | null {
  return saved.packets[programId]?.raw ?? null;
}

// ---- Tarih ----

export type DayState = "tamam" | "devam" | "bugun" | "gecmis" | "bekliyor";

/**
 * Telefonun tarihine göre önerilen gün. Tarih yalnızca öneri içindir, hiçbir gün kilitlenmez.
 * - Bugün programın içindeyse bugünün dersi; o ders bittiyse sıradaki bitmemiş ders.
 * - Program henüz başlamadıysa (ya da telefon tarihi geride kaldıysa) ilk bitmemiş ders.
 * - Program bittiyse ya da tarih anlamsızsa ilk bitmemiş ders; hepsi bittiyse null (tekrar çalışılabilir).
 */
export function suggestDay(program: WeeklyProgram, today: string): { index: number | null; when: "icinde" | "once" | "sonra" } {
  const inside = weeklyDayIndex(program.packet, today);
  const open = (i: number) => !weeklyDayStatus(program, i).done;
  const firstOpen = program.packet.days.findIndex((_, i) => open(i));
  if (inside !== null) {
    if (open(inside)) return { index: inside, when: "icinde" };
    // Bugünkü ders bitti: sıradaki bitmemiş ders (yoksa baştan ilk bitmemiş)
    const next = program.packet.days.findIndex((_, i) => i > inside && open(i));
    return { index: next >= 0 ? next : firstOpen >= 0 ? firstOpen : null, when: "icinde" };
  }
  const start = dateToDayNumber(program.packet.startDate);
  const now = dateToDayNumber(today);
  const before = start !== null && now !== null && now < start;
  return { index: firstOpen >= 0 ? firstOpen : null, when: before ? "once" : "sonra" };
}

export function dayState(program: WeeklyProgram, dayIndex: number, today: string, suggested: number | null): DayState {
  const status = weeklyDayStatus(program, dayIndex);
  if (status.done) return "tamam";
  if (status.answered > 0) return "devam";
  if (dayIndex === suggested) return "bugun";
  const now = weeklyDayIndex(program.packet, today);
  const start = dateToDayNumber(program.packet.startDate);
  const t = dateToDayNumber(today);
  // Tarihi geçmiş ama yapılmamış ders (geç alınan yayın ya da atlanan gün): erişilebilir, kaybolmaz
  const past = now !== null ? dayIndex < now : start !== null && t !== null && t - start >= program.packet.days.length;
  return past ? "gecmis" : "bekliyor";
}

export function programProgress(program: WeeklyProgram): { done: number; total: number } {
  const total = program.packet.days.length;
  let done = 0;
  for (let i = 0; i < total; i++) if (weeklyDayStatus(program, i).done) done++;
  return { done, total };
}

// ---- Ders akışı ----

/** Günün ders oturumu. Sorular ortak buildWeeklyDay'den, yalnızca o günün kazanımından gelir. */
export function startDaySession(program: WeeklyProgram, dayIndex: number, levels: StudentLevels | null): SessionState {
  const plan = buildWeeklyDay(program.packet, dayIndex, levels);
  return {
    slots: plan.slots,
    lesson: null,
    // Seviye kaydındaki cevap anahtarı bu metinle başlar: program ve gün başına tekil
    packetRaw: `W:${program.raw}:${dayIndex}`,
    day: dayIndex + 1,
    questions: plan.questions,
    index: 0,
    phase: plan.questions.length === 0 ? "bitti" : "soru",
    hint: null,
    stepQuestion: null,
    firstTry: true,
    results: [],
  };
}

export const sessionStarted = (s: SessionState | null | undefined) => !!s && (s.index > 0 || s.results.length > 0 || s.phase !== "soru");

/** Günü açar: kayıtlı oturum varsa o (sorular aynı kalır), yoksa yenisi kurulur ve kaydedilir. */
export function openDay(
  saved: WeeklySaved,
  key: string,
  programId: string,
  dayIndex: number,
  levels: StudentLevels | null,
): { saved: WeeklySaved; session: SessionState } | null {
  const pw = profileWeekly(saved, key);
  const program = pw.store.programs[programId];
  if (!program || dayIndex < 0 || dayIndex >= program.packet.days.length) return null;
  const k = dayKey(programId, dayIndex);
  const session = pw.sessions[k] ?? startDaySession(program, dayIndex, levels);
  const next = withProfile(saved, key, {
    ...pw,
    sessions: { ...pw.sessions, [k]: session },
    activeProgramId: programId,
    current: { programId, dayIndex },
  });
  return { saved: next, session };
}

/**
 * Asıl sorunun ilk cevabı haftalık kayda da yazılır (recordWeeklyAnswer yalnızca ilk cevabı tutar).
 * İlerleme ve seviye kaydı günlük planla aynı kurallarla güncellenir.
 */
export function answerDay(
  saved: WeeklySaved,
  key: string,
  programId: string,
  dayIndex: number,
  given: string,
  progress: Progress,
  levels: StudentLevels,
  now: number = Date.now(),
): { saved: WeeklySaved; session: SessionState; progress: Progress; levels: StudentLevels; correct: boolean; message: string } | null {
  const pw = profileWeekly(saved, key);
  const k = dayKey(programId, dayIndex);
  const session = pw.sessions[k];
  if (!session || !pw.store.programs[programId]) return null;
  const r = answer(session, given, progress, levels, now);
  let store = pw.store;
  if (r.session.results.length > session.results.length) {
    const attempt = r.session.results[r.session.results.length - 1];
    store = recordWeeklyAnswer(store, programId, dayIndex, session.index, attempt.correct);
  }
  const next = withProfile(saved, key, { ...pw, store, sessions: { ...pw.sessions, [k]: r.session } });
  return { saved: next, session: r.session, progress: r.progress, levels: r.levels ?? levels, correct: r.correct, message: r.message };
}

export function continueDay(saved: WeeklySaved, key: string, programId: string, dayIndex: number): WeeklySaved {
  const pw = profileWeekly(saved, key);
  const k = dayKey(programId, dayIndex);
  const session = pw.sessions[k];
  if (!session) return saved;
  return withProfile(saved, key, { ...pw, sessions: { ...pw.sessions, [k]: continueAfterHint(session) } });
}

/** Okuma dersi (ya da anlatım) tamamlandı */
export function markDayRead(saved: WeeklySaved, key: string, programId: string, dayIndex: number): WeeklySaved {
  const pw = profileWeekly(saved, key);
  const store = markWeeklyRead(pw.store, programId, dayIndex);
  return store === pw.store ? saved : withProfile(saved, key, { ...pw, store });
}

/**
 * Biten günü tekrar çalışmak için oturumu başa alır. Sorular aynıdır; haftalık kayıttaki ilk cevaplar ve
 * seviye kaydı değişmez (aynı cevap anahtarı ikinci kez sayılmaz).
 */
export function restartDay(saved: WeeklySaved, key: string, programId: string, dayIndex: number): WeeklySaved {
  const pw = profileWeekly(saved, key);
  const k = dayKey(programId, dayIndex);
  const session = pw.sessions[k];
  if (!session || session.questions.length === 0) return saved;
  const fresh: SessionState = { ...session, index: 0, phase: "soru", hint: null, stepQuestion: null, firstTry: true, results: [] };
  return withProfile(saved, key, { ...pw, sessions: { ...pw.sessions, [k]: fresh } });
}

/** Ders ekranından çıkınca yarım ders kaydı temizlenmez; yalnızca "son açılan ders" bilgisi silinir. */
export function leaveDay(saved: WeeklySaved, key: string): WeeklySaved {
  const pw = profileWeekly(saved, key);
  return pw.current ? withProfile(saved, key, { ...pw, current: null }) : saved;
}

/** Açılışta devam edilecek yarım ders: başlanmış ama bitmemiş */
export function unfinishedDay(saved: WeeklySaved, key: string): { programId: string; dayIndex: number } | null {
  const pw = profileWeekly(saved, key);
  const c = pw.current;
  if (!c) return null;
  const s = pw.sessions[dayKey(c.programId, c.dayIndex)];
  return s && s.phase !== "bitti" && sessionStarted(s) ? c : null;
}

/** Profilin haftalık ilerlemesini siler (programlar cihazda kalır). Ayarlar → İlerlemeyi sıfırla. */
export function resetProfileWeekly(saved: WeeklySaved, key: string): WeeklySaved {
  const profiles = { ...saved.profiles };
  delete profiles[key];
  return { ...saved, profiles };
}
