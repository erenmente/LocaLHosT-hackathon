// Günlük plan oturum akışı (A6) ve demo profilleri (A9)
import assert from "node:assert/strict";
import test from "node:test";
import { decodePacket } from "@shared/yanki/protocol";
import { buildDailyPlan, checkAnswer } from "@shared/yanki/seed";
import { MATH_SKILLS } from "@shared/yanki/content/kazanimlar";
import { answer, continueAfterHint, currentQuestion, skipQuestion, startSession, summary } from "../src/state/session.ts";
import { DEMO_PROFILES } from "../src/state/profiles.ts";

// Demo paketi: ilk soru 35 + 27 (Mali'nin testi bunu sabitliyor)
const DEMO_RAW = "daBfunQwbO6L"; // kanal 7, paket 1, G 1,4,12,2,10,5,5,3,22347 (kısa Y2 biçimi)
const demo = decodePacket(DEMO_RAW);
assert.ok(demo.ok);
const packet = demo.packet;

/** Sorunun yanlış cevabı: seçenekliyse doğru olmayan ilk seçenek, değilse 9999 */
const wrongOf = (q) => (q.choices ? q.choices.find((c) => !checkAnswer(q, c)) : "9999");

test("aynı paket her çağrıda aynı soruları üretir", () => {
  const a = startSession(packet, DEMO_RAW, {});
  const b = startSession(packet, DEMO_RAW, {});
  assert.deepEqual(a.questions, b.questions);
  assert.equal(a.day, 12);
  assert.equal(a.phase, "soru");
  assert.equal(a.questions.length, 20); // 10 mat + 5 türkçe + 5 fen
});

test("tam bir gün doğru cevaplarla biter; ilerleme ve özet tutarlı", () => {
  let s = startSession(packet, DEMO_RAW, {});
  let progress = {};
  const before = s;
  while (s.phase !== "bitti") {
    const q = currentQuestion(s);
    const r = answer(s, q.answer, progress);
    assert.equal(r.correct, true);
    assert.ok(r.message.length > 0);
    s = r.session;
    progress = r.progress;
  }
  assert.equal(currentQuestion(s), null);
  assert.equal(before.index, 0, "girdi değişmemeli");
  assert.equal(before.results.length, 0);
  const sum = summary(s);
  assert.equal(sum.total, 20);
  assert.equal(sum.correct, 20);
  assert.deepEqual(sum.bySubject.mat, { correct: 10, total: 10 });
  assert.deepEqual(sum.bySubject.turkce, { correct: 5, total: 5 });
  const totalSolved = Object.values(progress).reduce((n, p) => n + p.total, 0);
  assert.equal(totalSolved, 20);
  // bitti fazında cevap etkisiz
  const after = answer(s, "1", progress);
  assert.equal(after.session, s);
  assert.equal(after.progress, progress);
});

test("35 + 27 = 52 → elde ipucu → ara soru → asıl soruya dönüş; ilerleme yalnızca ilk denemede", () => {
  const s0 = startSession(packet, DEMO_RAW, {});
  assert.equal(currentQuestion(s0).text, "35 + 27 = ?");
  const skill = MATH_SKILLS.top.code;

  const r1 = answer(s0, "52", {});
  assert.equal(r1.correct, false);
  assert.equal(r1.session.phase, "ipucu");
  assert.match(r1.session.hint, /elde|Elde/);
  assert.equal(r1.session.stepQuestion.answer, "1");
  assert.equal(currentQuestion(r1.session).text, "35 + 27 = ?", "ipucu fazında asıl soru görünür");
  assert.deepEqual(r1.progress[skill], { correct: 0, total: 1 });
  assert.equal(r1.session.results[0].errorType, "elde");

  const s2 = continueAfterHint(r1.session);
  assert.equal(s2.phase, "ara-soru");
  assert.equal(currentQuestion(s2).step, true);

  const r3 = answer(s2, "1", r1.progress);
  assert.equal(r3.correct, true);
  assert.equal(r3.session.phase, "soru");
  assert.equal(r3.session.index, 0);
  assert.equal(r3.progress, r1.progress, "ara soru ilerlemeye sayılmaz");

  const r4 = answer(r3.session, "62", r3.progress);
  assert.equal(r4.correct, true);
  assert.equal(r4.session.index, 1);
  assert.equal(r4.session.phase, "soru");
  assert.deepEqual(r4.progress[skill], { correct: 0, total: 1 }, "ikinci deneme ilerlemeyi değiştirmez");
  assert.equal(r4.session.results.length, 1);
  assert.equal(summary(r4.session).correct, 0);
});

test("ara soruya yanlış cevap da asıl soruya döndürür", () => {
  const r1 = answer(startSession(packet, DEMO_RAW, {}), "52", {});
  const r2 = answer(continueAfterHint(r1.session), "5", r1.progress);
  assert.equal(r2.correct, false);
  assert.equal(r2.session.phase, "soru");
  assert.equal(r2.session.index, 0);
  assert.match(r2.message, /1/);
});

test("iki yanlıştan sonra doğru cevap gösterilir ve sonraki soruya geçilir", () => {
  const s0 = startSession(packet, DEMO_RAW, {});
  const r1 = answer(s0, "9999", {}); // nedeni bilinmeyen hata → ipucu yok
  assert.equal(r1.session.phase, "soru");
  assert.equal(r1.session.firstTry, false);
  assert.equal(r1.session.index, 0);
  const r2 = answer(r1.session, "9998", r1.progress);
  assert.equal(r2.correct, false);
  assert.match(r2.message, /62/);
  assert.equal(r2.session.index, 1);
  assert.equal(r2.session.phase, "soru");
  assert.equal(r2.session.firstTry, true);
  assert.deepEqual(r2.progress[MATH_SKILLS.top.code], { correct: 0, total: 1 });
});

test("skipQuestion sonraki soruya geçer, son sorudan sonra bitti", () => {
  let s = startSession(packet, DEMO_RAW, {});
  for (let i = 0; i < s.questions.length; i++) s = skipQuestion(s);
  assert.equal(s.phase, "bitti");
  assert.equal(skipQuestion(s), s);
  assert.equal(summary(s).correct, 0);
});

test("Türkçe çoktan seçmeli: yanlış seçenek ipucu verir, ara soru yoksa aynı soruya dönülür", () => {
  let s = startSession(packet, DEMO_RAW, {});
  let progress = {};
  while (currentQuestion(s).subject !== "turkce") {
    const r = answer(s, currentQuestion(s).answer, progress);
    s = r.session;
    progress = r.progress;
  }
  const q = currentQuestion(s);
  const wrong = wrongOf(q);
  const r1 = answer(s, wrong, progress);
  assert.equal(r1.session.phase, "ipucu");
  assert.equal(r1.session.hint, q.choiceHints[wrong]);
  assert.equal(r1.session.stepQuestion, null);
  assert.equal(r1.session.results.at(-1).errorType, "secenek");
  const s2 = continueAfterHint(r1.session);
  assert.equal(s2.phase, "soru");
  assert.equal(currentQuestion(s2).id, q.id);
  const r3 = answer(s2, q.answer, r1.progress);
  assert.equal(r3.correct, true);
  assert.equal(r3.session.index, s.index + 1);
});

test("demo profili A çarpma tekrar soruları üretir, B üretmez", () => {
  const [a, b] = DEMO_PROFILES;
  assert.equal(a.id, "A");
  assert.equal(b.id, "B");
  assert.deepEqual(b.progress, {});
  const extra = buildDailyPlan(packet, a.progress).filter((q) => q.review);
  assert.equal(extra.length, 3);
  assert.ok(extra.every((q) => q.skill === MATH_SKILLS.carp.code));
  assert.equal(buildDailyPlan(packet, b.progress).filter((q) => q.review).length, 0);

  // Oturumda review sorusu ilk denemede ilerlemeye sayılır ve sonuçta işaretlenir
  let s = startSession(packet, DEMO_RAW, a.progress);
  let progress = a.progress;
  while (!currentQuestion(s).review) {
    const r = answer(s, currentQuestion(s).answer, progress);
    s = r.session;
    progress = r.progress;
  }
  const before = progress[MATH_SKILLS.carp.code].total;
  const r = answer(s, currentQuestion(s).answer, progress);
  assert.equal(r.progress[MATH_SKILLS.carp.code].total, before + 1);
  assert.equal(r.session.results.at(-1).review, true);
  assert.deepEqual(a.progress[MATH_SKILLS.carp.code], { correct: 2, total: 6 }, "profil nesnesi değişmemeli");
});

test("G olmayan paket boş oturum açar", () => {
  const s = startSession({ channel: 7, seq: 1, template: "T", params: [1, 4, 3, 5, 10] }, "x", {});
  assert.equal(s.phase, "bitti");
  assert.equal(currentQuestion(s), null);
  assert.deepEqual(summary(s), { total: 0, correct: 0, bySubject: { mat: { correct: 0, total: 0 }, turkce: { correct: 0, total: 0 }, fen: { correct: 0, total: 0 } } });
});

test("T paketi (kesir dersi) önce notları, sonra o konunun alıştırmalarını verir", async () => {
  const { createLessonPacket } = await import("@shared/yanki/lessons");
  const { encodePacket } = await import("@shared/yanki/protocol");
  const { buildLesson } = await import("@shared/yanki/seed");
  const lessonPacket = createLessonPacket({ channel: 7, seq: 3, lessonNo: 12, questionCount: 5, seed: 42 });
  const raw = encodePacket(lessonPacket);
  const lesson = buildLesson(raw, 7);
  assert.ok(lesson, "ders açılmalı");
  assert.equal(lesson.steps[0].content.kind, "notes");
  const s = startSession(decodePacket(raw).packet, raw, {}, { title: lesson.title, notes: [...lesson.steps[0].content.notes] });
  assert.equal(s.questions.length, 5);
  assert.ok(s.questions.every((q) => q.subject === "mat" && q.skill === "M.4.1.6.1"));
  assert.ok(s.lesson && s.lesson.notes.length > 0);
  assert.equal(buildLesson(raw, 8), null, "başka kanalın dersi açılmaz");
});

test("D paketi (konu anlatımı) telefondaki kütüphaneden açılır, başka kanalda açılmaz", async () => {
  const { createTopicPacket, readTopic, TOPICS } = await import("@shared/yanki/topics");
  const { encodePacket } = await import("@shared/yanki/protocol");
  const first = TOPICS[0];
  const raw = encodePacket(createTopicPacket(7, 4, first.no));
  const topic = readTopic(raw, 7);
  assert.ok(topic, "konu açılmalı");
  assert.equal(topic.title, first.title);
  assert.ok(topic.paragraphs.length > 0);
  assert.equal(readTopic(raw, 8), null);
});
