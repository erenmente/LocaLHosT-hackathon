// Cihaz kaydı (A6): localStorage yoksa bellek yedeği, bozuk veri varsayılanlara döner
import assert from "node:assert/strict";
import test from "node:test";
import { loadState, resetState, saveState } from "../src/state/storage.ts";

const KEY = "yanki:v1";

/** Sahte localStorage: her test kendi kopyasını kurar */
function fakeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  const ls = {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => void map.set(k, String(v)),
    removeItem: (k) => void map.delete(k),
    map,
  };
  Object.defineProperty(globalThis, "localStorage", { value: ls, configurable: true, writable: true });
  return ls;
}

function removeStorage() {
  Object.defineProperty(globalThis, "localStorage", { value: undefined, configurable: true, writable: true });
}

const empty = {
  channel: null,
  lastPacketRaw: null,
  lastPacketDate: null,
  progress: {},
  levels: { skills: {}, processed: [] },
  session: null,
  profileId: null,
  seenPackets: [],
  pausedSession: null,
};

test("kayıt yoksa varsayılanlar", () => {
  fakeStorage();
  assert.deepEqual(loadState(), empty);
});

test("kaydet ve geri yükle", () => {
  const ls = fakeStorage();
  const state = {
    ...empty,
    channel: 7,
    lastPacketRaw: "daBfunQwbO6L",
    lastPacketDate: "2026-12-20",
    progress: { "M.4.1.4.1": { correct: 2, total: 6 } },
    profileId: "A",
    seenPackets: ["a", "b"],
  };
  saveState(state);
  assert.ok(ls.map.has(KEY));
  assert.deepEqual(loadState(), state);
  resetState();
  assert.ok(!ls.map.has(KEY));
  assert.deepEqual(loadState(), empty);
});

test("bozuk JSON varsayılana döner", () => {
  fakeStorage({ [KEY]: "{bozuk" });
  assert.deepEqual(loadState(), empty);
  fakeStorage({ [KEY]: "[1,2]" });
  assert.deepEqual(loadState(), empty);
  fakeStorage({ [KEY]: "null" });
  assert.deepEqual(loadState(), empty);
});

test("eksik ya da yanlış tipte alanlar varsayılanla birleşir", () => {
  fakeStorage({
    [KEY]: JSON.stringify({
      channel: "7",
      lastPacketRaw: 5,
      progress: { "M.4.1.2.1": { correct: 1, total: 2 }, kotu: { correct: "x" }, bos: null },
      session: { packetRaw: "x" }, // eksik alanlı oturum atılır
      seenPackets: ["a", 3, "b"],
      profileId: "B",
    }),
  });
  assert.deepEqual(loadState(), {
    ...empty,
    progress: { "M.4.1.2.1": { correct: 1, total: 2 } },
    profileId: "B",
    seenPackets: ["a", "b"],
  });
});

const goodQuestion = { id: "mat-top-35-27", subject: "mat", skill: "M.4.1.2.1", text: "35 + 27 = ?", answer: "62" };
const goodSession = {
  packetRaw: "4$({nM5TQq]y",
  day: 12,
  questions: [goodQuestion, { ...goodQuestion, id: "fen-1", subject: "fen", text: "Soru?", answer: "A", choices: ["A", "B"] }],
  index: 1,
  phase: "ipucu",
  hint: "İpucu",
  stepQuestion: null,
  firstTry: false,
  results: [],
};

test("geçerli oturum korunur", () => {
  fakeStorage({ [KEY]: JSON.stringify({ ...empty, channel: 7, session: goodSession }) });
  assert.deepEqual(loadState().session, goodSession);
  // bitmiş oturumda index = soru sayısı olabilir
  const done = { ...goodSession, index: 2, phase: "bitti" };
  fakeStorage({ [KEY]: JSON.stringify({ ...empty, session: done }) });
  assert.deepEqual(loadState().session, done);
});

test("bozuk oturum (faz, index, soru biçimi) atılır, kanal korunur", () => {
  const bad = [
    { ...goodSession, phase: "bilinmeyen" },
    { ...goodSession, index: -1 },
    { ...goodSession, index: 5 },
    { ...goodSession, index: 2, phase: "soru" }, // bitmemiş ama gösterilecek soru yok
    { ...goodSession, questions: [{ ...goodQuestion, answer: 62 }] },
    { ...goodSession, questions: [{ ...goodQuestion, subject: "muzik" }] },
    { ...goodSession, questions: [{ ...goodQuestion, text: undefined }] },
    { ...goodSession, questions: [null] },
    { ...goodSession, stepQuestion: { id: "x" } },
  ];
  for (const session of bad) {
    fakeStorage({ [KEY]: JSON.stringify({ ...empty, channel: 7, session }) });
    const loaded = loadState();
    assert.equal(loaded.session, null, JSON.stringify(session).slice(0, 80));
    assert.equal(loaded.channel, 7);
  }
});

test("seenPackets en fazla 50 kayıt tutar (en yeniler)", () => {
  fakeStorage();
  const many = Array.from({ length: 80 }, (_, i) => `p${i}`);
  saveState({ ...empty, seenPackets: many });
  const loaded = loadState().seenPackets;
  assert.equal(loaded.length, 50);
  assert.equal(loaded[0], "p30");
  assert.equal(loaded.at(-1), "p79");
});

test("localStorage yoksa bellek içi yedek çalışır", () => {
  removeStorage();
  resetState();
  assert.deepEqual(loadState(), empty);
  saveState({ ...empty, channel: 3 });
  assert.equal(loadState().channel, 3);
  resetState();
  assert.equal(loadState().channel, null);
});

test("localStorage hata fırlatırsa uygulama çökmez", () => {
  Object.defineProperty(globalThis, "localStorage", {
    value: {
      getItem() { throw new Error("kapalı"); },
      setItem() { throw new Error("dolu"); },
      removeItem() { throw new Error("kapalı"); },
    },
    configurable: true,
    writable: true,
  });
  assert.deepEqual(loadState(), empty);
  assert.doesNotThrow(() => saveState({ ...empty, channel: 1 }));
  assert.doesNotThrow(() => resetState());
  removeStorage();
});

test("ders gelince bekleyen günlük plan kaydedilir ve geri yüklenir", () => {
  fakeStorage();
  const paused = {
    packetRaw: "G-paket",
    day: 1,
    questions: [{ id: "q1", subject: "mat", skill: "M.4.1", text: "2 + 2 = ?", answer: "4" }],
    index: 0,
    phase: "soru",
    hint: null,
    stepQuestion: null,
    firstTry: true,
    results: [],
  };
  saveState({ ...empty, channel: 7, pausedSession: paused });
  assert.deepEqual(loadState().pausedSession, paused);
  // Bozuk bekleyen plan sessizce düşer
  saveState({ ...empty, channel: 7, pausedSession: { phase: "soru" } });
  assert.equal(loadState().pausedSession, null);
});
