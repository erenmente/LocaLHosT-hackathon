// Uyarlanabilir zorluk: oturum akışı, cihaz kaydı ve demo profilleri
import assert from "node:assert/strict";
import test from "node:test";
import { decodePacket, encodePacket } from "@shared/yanki/protocol";
import { buildDailyPlan, emptyLevels, skillLevel } from "@shared/yanki/seed";
import { MATH_SKILLS } from "@shared/yanki/content/kazanimlar";
import { answer, currentQuestion, startSession } from "../src/state/session.ts";
import { loadState, saveState } from "../src/state/storage.ts";
import { DEMO_PROFILES } from "../src/state/profiles.ts";

const DEMO_RAW = "daBfunQwbO6L"; // kanal 7, paket 1, G 1,4,12,2,10,5,5,3,22347
const packet = decodePacket(DEMO_RAW).packet;
const TOP = MATH_SKILLS.top.code;
const CARP = MATH_SKILLS.carp.code;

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

const wrongOf = (q) => (q.choices ? q.choices.find((c) => c !== q.answer) : "9999");

/** Soruları sırayla cevaplar; `pick` her soru için doğru mu yanlış mı cevap verileceğini söyler */
function play(s, progress, levels, pick, until = () => false) {
  let t = 0;
  while (s.phase !== "bitti" && !until(s)) {
    const q = currentQuestion(s);
    const ok = pick(q, s);
    const r = answer(s, ok ? q.answer : wrongOf(q), progress, levels, 1000 + t++);
    s = r.session;
    progress = r.progress;
    levels = r.levels;
    // Yanlıştan sonra ipucu/tekrar akışını kısa kes: asıl soruyu ikinci kez yanlışla geç
    while (s.phase !== "bitti" && currentQuestion(s)?.id === q.id && !s.firstTry) {
      const again = answer(s.phase === "ipucu" ? { ...s, phase: "soru" } : s, wrongOf(q), progress, levels, 1000 + t++);
      s = again.session;
      progress = again.progress;
      levels = again.levels;
    }
  }
  return { s, progress, levels };
}

/** Toplama ve çarpması orta seviyede kayıt: yükselme/düşme akışını sınamak için */
function midLevels() {
  const l = emptyLevels();
  for (const skill of [TOP, CARP]) l.skills[skill] = { ...skillLevel(l, skill), difficulty: 2 };
  return l;
}

test("yeni öğrenci: dört işlem kolaydan başlar, Türkçe ve fen standart; kayıtsız eski çağrı standart", () => {
  const standard = buildDailyPlan(packet);
  assert.equal(standard[0].text, "35 + 27 = ?");
  const s = startSession(packet, DEMO_RAW, {}, null, emptyLevels());
  assert.deepEqual(s.slots, standard, "yuvalar standart");
  const ops = s.questions.filter((q) => q.subject === "mat" && q.math);
  assert.ok(ops.length > 0 && ops.every((q) => q.adaptive?.difficulty === 1));
  assert.deepEqual(s.questions.filter((q) => q.subject !== "mat"), standard.filter((q) => q.subject !== "mat"));
  // Seviye verilmeyen eski çağrı standart planı verir
  assert.deepEqual(startSession(packet, DEMO_RAW, {}).questions, standard);
  assert.equal(startSession(packet, DEMO_RAW, {}).slots, undefined);
});

test("yeni öğrenci 3 doğru toplamayla kolaydan ortaya çıkar; kalan toplamalar standart soruya döner", () => {
  const topPacket = { ...packet, params: [1, 4, 12, 2, 10, 5, 5, 1, 22347] };
  const start = startSession(topPacket, encodePacket(topPacket), {}, null, emptyLevels());
  const tops = start.questions.map((q, i) => (q.skill === TOP ? i : -1)).filter((i) => i >= 0);
  const third = tops[2];
  const { s, levels } = play(start, {}, emptyLevels(), () => true, (x) => x.index > third);
  assert.equal(skillLevel(levels, TOP).difficulty, 2);
  const laterIdx = tops.filter((i) => i > third);
  assert.ok(laterIdx.length > 0);
  for (const i of laterIdx) assert.deepEqual(s.questions[i], start.slots[i], "orta seviye = öğretmenin standart sorusu");
});

test("oturumda 3 doğru toplama seviyeyi yükseltir; kalan toplama soruları zorlaşır, çözülenler değişmez", () => {
  // Toplama odaklı plan: 10 matematik sorusunun 5'i toplama
  const topPacket = { ...packet, params: [1, 4, 12, 2, 10, 5, 5, 1, 22347] };
  const start = startSession(topPacket, encodePacket(topPacket), {}, null, midLevels());
  const tops = start.questions.map((q, i) => (q.skill === TOP ? i : -1)).filter((i) => i >= 0);
  assert.ok(tops.length >= 4, "demo planında en az 4 toplama sorusu olmalı");
  const third = tops[2];
  const { s, levels } = play(start, {}, midLevels(), () => true, (x) => x.index > third);
  assert.equal(skillLevel(levels, TOP).difficulty, 3);
  assert.equal(skillLevel(levels, TOP).correctStreak, 0, "seviye değişince seri sıfırlanır");
  assert.deepEqual(s.questions.slice(0, third + 1), start.questions.slice(0, third + 1), "çözülmüş sorular aynı");
  const later = s.questions.slice(third + 1);
  assert.ok(later.filter((q) => q.skill === TOP).every((q) => q.adaptive?.difficulty === 3));
  assert.deepEqual(later.filter((q) => q.skill !== TOP), start.questions.slice(third + 1).filter((q) => q.skill !== TOP));
});

test("oturumda 2 yanlış çarpma seviyeyi düşürür; sonraki çarpmalar kolaylaşır, toplama etkilenmez", () => {
  const start = startSession(packet, DEMO_RAW, {}, null, midLevels());
  const carps = start.questions.map((q, i) => (q.skill === CARP ? i : -1)).filter((i) => i >= 0);
  const second = carps[1];
  const { s, levels } = play(start, {}, midLevels(), (q) => q.skill !== CARP, (x) => x.index > second);
  assert.equal(skillLevel(levels, CARP).difficulty, 1);
  assert.equal(skillLevel(levels, TOP).difficulty, 2);
  assert.ok(s.questions.slice(second + 1).filter((q) => q.skill === CARP).every((q) => q.adaptive?.difficulty === 1 && q.choices.length === 4));
});

test("aynı cevap iki kez işlenmez (aynı kayıt iki kez gelirse ilerleme ve seviye değişmez)", () => {
  const s = startSession(packet, DEMO_RAW, {}, null, emptyLevels());
  const q = currentQuestion(s);
  const first = answer(s, q.answer, {}, emptyLevels(), 1);
  assert.equal(skillLevel(first.levels, q.skill).totalCorrect, 1);
  // Eski oturum durumu yeniden işlenirse (çift dokunuş, kaydın iki kez yüklenmesi)
  const again = answer(s, q.answer, first.progress, first.levels, 2);
  assert.equal(again.levels, first.levels);
  assert.deepEqual(again.progress, first.progress);
  assert.equal(skillLevel(again.levels, q.skill).totalCorrect, 1);
});

test("uygulama kapatılıp açılınca seviyeler ve yarım oturum korunur", () => {
  fakeStorage();
  const start = startSession(packet, DEMO_RAW, {}, null, emptyLevels());
  const { s, progress, levels } = play(start, {}, emptyLevels(), () => true, (x) => x.index >= 6);
  saveState({ ...loadState(), channel: 7, session: s, progress, levels, lastPacketRaw: DEMO_RAW });
  const reopened = loadState();
  assert.deepEqual(reopened.levels, levels);
  assert.deepEqual(reopened.session, s);
  assert.deepEqual(reopened.session.slots, start.slots);
  // Kaldığı yerden devam ederken seviye kaydı aynen kullanılır
  const q = currentQuestion(reopened.session);
  const r = answer(reopened.session, q.answer, reopened.progress, reopened.levels, 99);
  assert.equal(skillLevel(r.levels, q.skill).totalCorrect, skillLevel(levels, q.skill).totalCorrect + 1);
});

test("eski kayıt (seviyesiz, yuvasız oturum) sorunsuz yüklenir; ilerleme kaybolmaz", () => {
  const old = startSession(packet, DEMO_RAW, {}); // eski sürüm: slots yok
  const oldRecord = {
    channel: 7,
    lastPacketRaw: DEMO_RAW,
    lastPacketDate: "2026-12-19",
    progress: { [CARP]: { correct: 2, total: 6 } },
    session: old,
    profileId: "A",
    seenPackets: [DEMO_RAW],
  };
  fakeStorage({ "yanki:v1": JSON.stringify(oldRecord) });
  const loaded = loadState();
  assert.deepEqual(loaded.levels, emptyLevels());
  assert.deepEqual(loaded.progress, oldRecord.progress);
  assert.deepEqual(loaded.session, old);
  // Yuvasız eski oturumda cevap verilebilir, seviye kaydı başlar, sorular değişmez
  const { s, levels } = play(loaded.session, loaded.progress, loaded.levels, () => true, (x) => x.index >= 5);
  assert.deepEqual(s.questions, old.questions);
  assert.ok(Object.keys(levels.skills).length > 0);
  // Bozuk yuvalar atılır, oturum korunur
  fakeStorage({ "yanki:v1": JSON.stringify({ ...oldRecord, session: { ...old, slots: [{ bozuk: true }] }, levels: "bozuk" }) });
  const broken = loadState();
  assert.equal(broken.session.slots, undefined);
  assert.deepEqual(broken.session.questions, old.questions);
  assert.deepEqual(broken.levels, emptyLevels());
});

test("demo profilleri: aynı paket A'da kolay çarpma + çarpma tekrarı, B'de kolay başlangıç, C'de zor problemler", () => {
  const [a, b, c] = DEMO_PROFILES;
  assert.deepEqual([a.id, b.id, c.id], ["A", "B", "C"]);
  const planA = startSession(packet, DEMO_RAW, a.progress, null, a.levels).questions;
  const planB = startSession(packet, DEMO_RAW, b.progress, null, b.levels).questions;
  const planC = startSession(packet, DEMO_RAW, c.progress, null, c.levels).questions;
  // B yeni başlıyor: dört işlem kolay
  assert.ok(planB.filter((q) => q.math).every((q) => q.adaptive?.difficulty === 1));
  assert.equal(planA[0].text, "35 + 27 = ?", "Ayşe'nin toplaması orta seviyede");
  assert.ok(planA.filter((q) => q.skill === CARP).every((q) => q.adaptive?.difficulty === 1));
  assert.deepEqual(planA.filter((q) => q.review).map((q) => q.skill), [CARP, CARP, CARP]);
  assert.equal(planC[0].adaptive?.difficulty, 3);
  assert.ok(planC.filter((q) => q.skill === TOP || q.skill === CARP).every((q) => q.adaptive?.difficulty === 3));
  // Türkçe ve fen herkes için aynı
  const others = (plan) => plan.filter((q) => q.subject !== "mat");
  assert.deepEqual(others(planA), others(planB));
  assert.deepEqual(others(planC), others(planB));
});
