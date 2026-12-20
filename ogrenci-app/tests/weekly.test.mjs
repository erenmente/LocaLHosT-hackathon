// Haftalık program (W paketi): alma, saklama, ders akışı, tarih, profiller, sesle paylaşma, geriye uyum
import assert from "node:assert/strict";
import test from "node:test";
import { decodePacket, encodePacket } from "@shared/yanki/protocol";
import { createTopicPacket, readTopic } from "@shared/yanki/topics";
import { checkAnswer, emptyLevels, weeklyDayStatus, WEEKLY_TOPIC_SUPPORT } from "@shared/yanki/seed";
import { decodeWeekly, encodeWeekly, isWeeklyText, weeklyDayDate } from "@shared/yanki/weekly";
import { decodeSamples } from "@shared/yanki/wave";
import {
  activeProgram,
  answerDay,
  dayKey,
  dayState,
  emptyWeekly,
  leaveDay,
  listPrograms,
  loadWeekly,
  markDayRead,
  normalizeWeekly,
  openDay,
  profileWeekly,
  programProgress,
  receiveProgram,
  resetProfileWeekly,
  restartDay,
  saveWeekly,
  shareText,
  suggestDay,
  unfinishedDay,
  WEEKLY_KEY,
} from "../src/state/weekly.ts";
import { loadState, saveState } from "../src/state/storage.ts";
import { buildShareSignal, SHARE_REPEAT } from "../src/audio/share.ts";

const CH = 7;
const A = "A";
const B = "B";
const support = [...WEEKLY_TOPIC_SUPPORT.values()];
const questionTopics = support.filter((s) => s.mode === "soru");
const readingTopics = support.filter((s) => s.mode === "okuma");
// Dört işlem konusu (ipucu ve uyarlanabilir zorluk için)
const mathTopic = support.find((s) => s.source === "dort-islem");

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

/** n günlük program: soru konuları ve araya bir okuma dersi */
function makeRaw(n, { start = "2026-12-21", id = 100, channel = CH, seed = 1234, days } = {}) {
  const list =
    days ??
    Array.from({ length: n }, (_, i) => {
      if (i === 2) return { topic: readingTopics[0].topicNo, questions: 0 };
      const s = i === 0 ? mathTopic : questionTopics[i % questionTopics.length];
      return { topic: s.topicNo, questions: 5 };
    });
  return encodeWeekly({ contentVersion: 1, channel, broadcastId: id, startDate: start, seed, days: list });
}

const RAW7 = makeRaw(7);

function receive(saved, raw = RAW7, key = A, now = 1000) {
  const r = receiveProgram(saved, key, raw, CH, now);
  assert.ok(r.status === "yeni" || r.status === "tekrar", r.message);
  return r;
}

/** Günün bütün sorularını ilk denemede doğru cevaplar */
function solveDay(saved, key, programId, day, progress = {}, levels = emptyLevels()) {
  let s = openDay(saved, key, programId, day, levels).saved;
  for (let guard = 0; guard < 100; guard++) {
    const session = profileWeekly(s, key).sessions[dayKey(programId, day)];
    if (session.phase === "bitti") break;
    const q = session.questions[session.index];
    const r = answerDay(s, key, programId, day, q.answer, progress, levels);
    s = r.saved;
    progress = r.progress;
    levels = r.levels;
  }
  return { saved: s, progress, levels };
}

test("W paketi alınır: yeni program, gün sayısı paketten, orijinal paket saklanır", () => {
  const r = receive(emptyWeekly());
  assert.equal(r.status, "yeni");
  assert.equal(r.message, "7 günlük eğitim programı aldın.");
  assert.equal(r.program.packet.days.length, 7);
  assert.equal(shareText(r.saved, r.program.id), RAW7);
  assert.equal(activeProgram(profileWeekly(r.saved, A)).id, `${CH}:100`);
});

test("1, 3, 5 ve 7 günlük programlar alınır, her günü açılır", () => {
  for (const n of [1, 3, 5, 7]) {
    const raw = makeRaw(n, { id: n });
    assert.equal(isWeeklyText(raw), true);
    const r = receive(emptyWeekly(), raw);
    assert.equal(r.message, `${n} günlük eğitim programı aldın.`);
    const program = r.program;
    assert.deepEqual(programProgress(program), { done: 0, total: n });
    let s = r.saved;
    for (let d = 0; d < n; d++) {
      const o = openDay(s, A, program.id, d, emptyLevels());
      assert.ok(o, `${n} günlük, ${d + 1}. gün açılmalı`);
      assert.equal(o.session.questions.length, program.packet.days[d].questions);
      s = o.saved;
    }
    assert.equal(openDay(s, A, program.id, n, emptyLevels()), null);
  }
});

test("başka kanalın programı ve bozuk paket reddedilir, kayıt değişmez", () => {
  const saved = emptyWeekly();
  const other = receiveProgram(saved, A, makeRaw(3, { channel: 9 }), CH);
  assert.equal(other.status, "red");
  assert.equal(other.reason, "kanal");
  const broken = RAW7.slice(0, -1) + (RAW7.endsWith("0") ? "1" : "0");
  const bad = receiveProgram(saved, A, broken, CH);
  assert.equal(bad.status, "red");
  assert.equal(other.saved, saved);
});

test("yerel kayıt: kapatıp açınca program, cevaplar ve sorular aynı", () => {
  const ls = fakeStorage();
  let s = receive(emptyWeekly()).saved;
  const id = `${CH}:100`;
  s = openDay(s, A, id, 0, emptyLevels()).saved;
  const q = profileWeekly(s, A).sessions[dayKey(id, 0)].questions[0];
  s = answerDay(s, A, id, 0, q.answer, {}, emptyLevels()).saved;
  saveWeekly(s);
  assert.ok(ls.map.has(WEEKLY_KEY));
  const back = loadWeekly();
  assert.deepEqual(back, s);
  const pw = profileWeekly(back, A);
  assert.equal(pw.store.programs[id].answers["0:0"], true);
  assert.deepEqual(pw.sessions[dayKey(id, 0)].questions, profileWeekly(s, A).sessions[dayKey(id, 0)].questions);
});

test("bozuk kayıt uygulamayı çökertmez", () => {
  fakeStorage({ [WEEKLY_KEY]: "{bozuk" });
  assert.deepEqual(loadWeekly(), emptyWeekly());
  const odd = normalizeWeekly({ packets: { x: { raw: "????" }, y: 5 }, profiles: { A: { store: 3, sessions: { "q|1": {} } } } });
  assert.deepEqual(odd.packets, {});
  assert.deepEqual(odd.profiles.A.sessions, {});
});

test("tarih: bugün programın içindeyse o gün önerilir, öncesi ve sonrası kilitlenmez", () => {
  const program = receive(emptyWeekly()).program;
  assert.deepEqual(suggestDay(program, "2026-12-21"), { index: 0, when: "icinde" });
  assert.deepEqual(suggestDay(program, "2026-12-24"), { index: 3, when: "icinde" });
  // Program başlamadan: ilk ders önerilir
  assert.deepEqual(suggestDay(program, "2026-12-15"), { index: 0, when: "once" });
  // Program bitti ama hiç çalışılmadı: ilk bitmemiş ders
  assert.deepEqual(suggestDay(program, "2027-02-01"), { index: 0, when: "sonra" });
  // Telefon tarihi tamamen yanlış (2026 öncesi, geçersiz metin): çökmez, ilk ders önerilir
  for (const wrong of ["2001-01-01", "1970-01-01", "bozuk", ""]) {
    const r = suggestDay(program, wrong);
    assert.equal(r.index, 0, wrong);
  }
  // Gelecek gün de açılabilir (manuel erişim)
  assert.ok(openDay(receive(emptyWeekly()).saved, A, program.id, 6, emptyLevels()));
});

test("tarih değişince öneri değişir, eski dersler erişilebilir kalır", () => {
  let s = receive(emptyWeekly()).saved;
  const id = `${CH}:100`;
  s = solveDay(s, A, id, 0).saved;
  const p = profileWeekly(s, A).store.programs[id];
  assert.equal(dayState(p, 0, "2026-12-22", suggestDay(p, "2026-12-22").index), "tamam");
  assert.equal(suggestDay(p, "2026-12-22").index, 1);
  assert.equal(suggestDay(p, "2026-12-26").index, 5);
  // Bugünkü ders bittiyse sıradaki bitmemiş ders önerilir
  assert.deepEqual(suggestDay(p, "2026-12-21"), { index: 1, when: "icinde" });
  assert.ok(openDay(s, A, id, 0, emptyLevels()));
});

test("geç alınan program: kaçan günler 'Yapılmadı' olarak kalır, açılabilir", () => {
  const r = receive(emptyWeekly());
  const p = r.program;
  const today = "2026-12-24"; // 4. gün
  const sug = suggestDay(p, today).index;
  assert.equal(sug, 3);
  assert.deepEqual([0, 1, 2].map((d) => dayState(p, d, today, sug)), ["gecmis", "gecmis", "gecmis"]);
  assert.equal(dayState(p, 3, today, sug), "bugun");
  assert.equal(dayState(p, 4, today, sug), "bekliyor");
  // Program tamamen geçtikten sonra alındı
  const late = "2027-01-10";
  assert.equal(dayState(p, 6, late, suggestDay(p, late).index), "gecmis");
  for (let d = 0; d < 3; d++) assert.ok(openDay(r.saved, A, p.id, d, emptyLevels()));
  assert.equal(weeklyDayDate(p.packet, 0), "2026-12-21");
});

test("program bitince bütün günler tamam, tekrar çalışılabilir, ilk cevaplar değişmez", () => {
  let s = receive(emptyWeekly()).saved;
  const id = `${CH}:100`;
  for (let d = 0; d < 7; d++) {
    if (d === 2) s = markDayRead(openDay(s, A, id, d, emptyLevels()).saved, A, id, d);
    else s = solveDay(s, A, id, d).saved;
  }
  const p = profileWeekly(s, A).store.programs[id];
  assert.deepEqual(programProgress(p), { done: 7, total: 7 });
  assert.deepEqual(suggestDay(p, "2027-01-05"), { index: null, when: "sonra" });
  const answersBefore = p.answers;
  s = restartDay(s, A, id, 0);
  const session = profileWeekly(s, A).sessions[dayKey(id, 0)];
  assert.equal(session.index, 0);
  assert.equal(session.phase, "soru");
  // Tekrar çalışırken yanlış cevap verilse de ilk cevap kaydı aynı kalır
  s = answerDay(s, A, id, 0, "yanlış-cevap", {}, emptyLevels()).saved;
  assert.deepEqual(profileWeekly(s, A).store.programs[id].answers, answersBefore);
});

test("yarım bırakılan ders: kaldığı yerden aynı sorularla devam eder", () => {
  fakeStorage();
  let s = receive(emptyWeekly()).saved;
  const id = `${CH}:100`;
  let levels = emptyLevels();
  s = openDay(s, A, id, 0, levels).saved;
  const first = profileWeekly(s, A).sessions[dayKey(id, 0)];
  for (let i = 0; i < 2; i++) {
    const session = profileWeekly(s, A).sessions[dayKey(id, 0)];
    const r = answerDay(s, A, id, 0, session.questions[session.index].answer, {}, levels);
    s = r.saved;
    levels = r.levels;
  }
  saveWeekly(s);
  const back = loadWeekly();
  assert.deepEqual(unfinishedDay(back, A), { programId: id, dayIndex: 0 });
  // Seviye kaydı değişse bile kayıtlı oturum aynı soruları verir
  const reopened = openDay(back, A, id, 0, { skills: {}, processed: [] });
  assert.equal(reopened.session.index, 2);
  assert.deepEqual(reopened.session.questions.slice(0, 2), first.questions.slice(0, 2));
  assert.deepEqual(weeklyDayStatus(profileWeekly(back, A).store.programs[id], 0).answered, 2);
  // Programa dönünce yarım ders kaybolmaz, yalnızca açılışta devam önerisi kalkar
  const left = leaveDay(back, A);
  assert.equal(unfinishedDay(left, A), null);
  assert.equal(openDay(left, A, id, 0, emptyLevels()).session.index, 2);
});

test("tekrarlanan paket ilerlemeyi sıfırlamaz", () => {
  let s = receive(emptyWeekly()).saved;
  const id = `${CH}:100`;
  s = solveDay(s, A, id, 0).saved;
  const before = profileWeekly(s, A);
  const again = receiveProgram(s, A, RAW7, CH, 99999);
  assert.equal(again.status, "tekrar");
  const after = profileWeekly(again.saved, A);
  assert.deepEqual(after.store.programs[id].answers, before.store.programs[id].answers);
  assert.deepEqual(after.sessions, before.sessions);
  assert.equal(again.saved.packets[id].receivedAt, 1000);
});

test("yeni program eskiyi silmez; aynı numarayla farklı program eskiyi bozmaz", () => {
  let s = receive(emptyWeekly()).saved;
  s = solveDay(s, A, `${CH}:100`, 0).saved;
  const second = receive(s, makeRaw(3, { id: 101, start: "2026-12-28" }), A, 2000);
  assert.equal(second.status, "yeni");
  s = second.saved;
  const pw = profileWeekly(s, A);
  assert.equal(listPrograms(pw).length, 2);
  assert.equal(activeProgram(pw).id, `${CH}:101`);
  assert.equal(pw.store.programs[`${CH}:100`].answers["0:0"], true);
  // Aynı kanal + yayın numarası, farklı içerik
  const clash = receiveProgram(s, A, makeRaw(5, { id: 100, seed: 9 }), CH);
  assert.equal(clash.status, "cakisma");
  assert.equal(clash.saved, s);
});

test("farklı öğrenci profilleri ayrı ilerler, program ikisinde de görünür", () => {
  let s = receive(emptyWeekly()).saved;
  const id = `${CH}:100`;
  s = solveDay(s, A, id, 0).saved;
  const pb = profileWeekly(s, B);
  assert.ok(pb.store.programs[id], "B profili de programı görmeli");
  assert.deepEqual(pb.store.programs[id].answers, {});
  assert.deepEqual(pb.sessions, {});
  s = openDay(s, B, id, 1, emptyLevels()).saved;
  assert.equal(profileWeekly(s, A).sessions[dayKey(id, 1)], undefined);
  // A'nın sıfırlanması B'yi ve programı etkilemez
  const reset = resetProfileWeekly(s, A);
  assert.deepEqual(profileWeekly(reset, A).store.programs[id].answers, {});
  assert.ok(profileWeekly(reset, B).sessions[dayKey(id, 1)]);
  assert.equal(shareText(reset, id), RAW7);
});

test("konu-soru eşleşmesi: her soru konusunda sorular yalnızca o kazanımdan", () => {
  assert.equal(support.length, 48);
  assert.equal(questionTopics.length, 30);
  assert.equal(readingTopics.length, 18);
  for (const t of questionTopics) {
    const raw = makeRaw(1, { id: t.topicNo, days: [{ topic: t.topicNo, questions: 5 }] });
    const r = receive(emptyWeekly(), raw);
    const { session } = openDay(r.saved, A, r.program.id, 0, emptyLevels());
    assert.equal(session.questions.length, 5, t.title);
    for (const q of session.questions) assert.equal(q.skill, t.skill, `${t.title}: ${q.text}`);
  }
});

test("yalnızca okuma dersleri: soru üretilmez, 'okudum' ile tamamlanır", () => {
  for (const t of readingTopics) {
    const raw = makeRaw(1, { id: t.topicNo, days: [{ topic: t.topicNo, questions: 0 }] });
    const r = receive(emptyWeekly(), raw);
    const o = openDay(r.saved, A, r.program.id, 0, emptyLevels());
    assert.equal(o.session.questions.length, 0, t.title);
    assert.equal(o.session.phase, "bitti");
    let p = profileWeekly(o.saved, A).store.programs[r.program.id];
    assert.equal(weeklyDayStatus(p, 0).done, false);
    const read = markDayRead(o.saved, A, r.program.id, 0);
    p = profileWeekly(read, A).store.programs[r.program.id];
    assert.equal(weeklyDayStatus(p, 0).done, true);
    // Soru gönderilmeye çalışılırsa paket hiç kurulamaz (sahte soru yok)
    assert.throws(() => makeRaw(1, { days: [{ topic: t.topicNo, questions: 5 }] }));
  }
});

test("yanlış cevap ipucu ve uyarlanabilir seviye haftalık derste çalışır", () => {
  let s = receive(emptyWeekly()).saved;
  const id = `${CH}:100`;
  s = openDay(s, A, id, 0, emptyLevels()).saved;
  const q = profileWeekly(s, A).sessions[dayKey(id, 0)].questions[0];
  const wrong = String(Number(q.answer) + 10);
  assert.equal(checkAnswer(q, wrong), false);
  const r = answerDay(s, A, id, 0, wrong, {}, emptyLevels());
  assert.equal(r.correct, false);
  assert.ok(["ipucu", "soru"].includes(r.session.phase));
  assert.equal(r.session.firstTry, false);
  // İlk cevap (yanlış) kaydedildi, seviye kaydı bu kazanımı işledi
  assert.equal(profileWeekly(r.saved, A).store.programs[id].answers["0:0"], false);
  assert.equal(r.levels.skills[mathTopic.skill].totalWrong, 1);
  // Art arda 3 doğru seviyeyi yükseltir
  const solved = solveDay(emptyWeeklyWith(), A, id, 0);
  assert.equal(solved.levels.skills[mathTopic.skill].difficulty, 2);
});

function emptyWeeklyWith() {
  return receive(emptyWeekly()).saved;
}

test("programı sesle paylaşma: yalnızca orijinal paket, 3 tekrar, diğer telefon kendi geçmişiyle açar", async () => {
  let s = receive(emptyWeekly()).saved;
  const id = `${CH}:100`;
  s = solveDay(s, A, id, 0).saved;
  const text = shareText(s, id);
  assert.equal(text, RAW7);
  // Paylaşılan metin yalnızca W paketidir: içinde cevap, profil ya da seviye yok
  assert.equal(text.length, 21);
  assert.ok(decodeWeekly(text).ok);
  const signal = await buildShareSignal(text, 48000, SHARE_REPEAT);
  const heard = await decodeSamples(signal, 48000);
  assert.deepEqual(heard, [RAW7, RAW7, RAW7]);
  // Arkadaşın telefonu (boş kayıt): aynı program, boş ilerleme
  const friend = receiveProgram(emptyWeekly(), A, heard[0], CH, 5000);
  assert.equal(friend.status, "yeni");
  assert.deepEqual(friend.program.answers, {});
  assert.deepEqual(friend.program.packet, profileWeekly(s, A).store.programs[id].packet);
});

test("eski paketler: G, T ve D W sanılmaz ve eskisi gibi çözülür; eski kayıt bozulmaz", () => {
  const g = encodePacket({ channel: CH, seq: 1, template: "G", params: [1, 4, 12, 2, 10, 5, 5, 3, 8492] });
  const t = encodePacket({ channel: CH, seq: 3, template: "T", params: [1, 4, 3, 5, 10] });
  const d = encodePacket(createTopicPacket(CH, 4, 1));
  for (const raw of [g, t, d, "Y1|7|1|G|1,4,12,2,10,5,5,3,8492|47"]) {
    assert.equal(isWeeklyText(raw), false, raw);
    assert.equal(decodePacket(raw).ok, true, raw);
  }
  assert.ok(readTopic(d, CH));
  // Eski kayıt (yanki:v1) haftalık kayıttan etkilenmez
  const ls = fakeStorage();
  const old = { ...loadState(), channel: CH, lastPacketRaw: g, lastPacketDate: "2026-12-19", progress: { "M.4.1.2.1": { correct: 3, total: 4 } } };
  saveState(old);
  const before = ls.map.get("yanki:v1");
  saveWeekly(receive(emptyWeekly()).saved);
  assert.equal(ls.map.get("yanki:v1"), before);
  assert.deepEqual(loadState(), old);
  // Haftalık kaydı olmayan eski cihaz boş başlar
  ls.map.delete(WEEKLY_KEY);
  assert.deepEqual(loadWeekly(), emptyWeekly());
});
