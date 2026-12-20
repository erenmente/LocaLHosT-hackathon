// Haftalık program (W paketi) testleri. Paket kurmadan çalışır (Node 22.18+): node --test shared/yanki/weekly-test.mjs
// Gerçek ggwave (WASM) testi için kökte `npm ci` yapılmış olmalı (ggwave kök bağımlılığı).
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

// Kaynak dosyalar uzantısız import kullanıyor (Next.js ve Vite böyle çözer), Node için .ts ekle
registerHooks({
  resolve(specifier, context, next) {
    const bare = specifier.startsWith(".") && !/\.\w+$/.test(specifier);
    return next(bare ? `${specifier}.ts` : specifier, context);
  },
});

const W = await import("./weekly.ts");
const S = await import("./seed/index.ts");
const { decodePacket, encodePacket, encodePacketLong, seededRandom, TEMPLATES } = await import("./protocol.ts");
const { createTopicPacket, readTopic, TOPICS } = await import("./topics/index.ts");
const { createLessonPacket } = await import("./lessons.ts");

const SUPPORT = [...S.WEEKLY_TOPIC_SUPPORT.values()];
const QUESTION_TOPICS = SUPPORT.filter((s) => s.mode === "soru");
const ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ.-:+=^!/*?&<>()[]{}@%$#";

/** Rastgele ama geçerli program (konu ve soru sayısı cihaz içeriğine uygun) */
function randomProgram(rng, length) {
  const pick = (list) => list[Math.floor(rng() * list.length)];
  const int = (n) => Math.floor(rng() * n);
  const days = Array.from({ length: length ?? pick(W.WEEKLY_LENGTHS) }, () => {
    const s = pick(SUPPORT);
    return { topic: s.topicNo, questions: pick(s.allowedCounts) };
  });
  return {
    contentVersion: 1, channel: int(256), broadcastId: int(65536),
    startDate: W.dayNumberToDate(int(4096)), seed: int(65536), days,
  };
}

/** Testlerde kullanılan en büyük W paketi: 7 gün, her alan en büyük değerinde */
const LARGEST = {
  contentVersion: 1, channel: 255, broadcastId: 65535, startDate: W.dayNumberToDate(4095), seed: 65535,
  days: [91, 90, 89, 51, 24, 20, 11].map((topic) => ({ topic, questions: S.topicSupport(topic).allowedCounts.at(-1) })),
};

// ---- Kodlama ----

test("1000 farklı geçerli program encode → decode aynı programı verir", () => {
  const rng = seededRandom(2026);
  const seen = new Set();
  for (let i = 0; i < 1000; i++) {
    const p = randomProgram(rng);
    const raw = W.encodeWeekly(p);
    seen.add(raw);
    assert.equal(raw.length, W.WEEKLY_CHARS[p.days.length]);
    assert.match(raw, /^[\x21-\x7e]+$/, "yalnızca yazdırılabilir ASCII, boşluk ve | yok");
    assert.ok(!raw.includes("|"));
    const d = W.decodeWeekly(raw);
    assert.ok(d.ok, `${raw}: ${d.message}`);
    assert.deepEqual(d.packet, p);
    assert.equal(W.isWeeklyText(raw), true);
    // Eski çözücü W paketini açmaz (12 karakterlik 1 günlük paket dahil)
    assert.equal(decodePacket(raw).ok, false);
  }
  assert.equal(seen.size, 1000);
});

test("1, 3, 5 ve 7 günlük programlar: 12, 15, 18, 21 karakter", () => {
  assert.deepEqual(W.WEEKLY_CHARS, { 1: 12, 3: 15, 5: 18, 7: 21 });
  const rng = seededRandom(7);
  for (const n of W.WEEKLY_LENGTHS) {
    for (let i = 0; i < 50; i++) {
      const p = randomProgram(rng, n);
      const raw = W.encodeWeekly(p);
      assert.equal(raw.length, W.WEEKLY_CHARS[n]);
      const d = W.decodeWeekly(raw);
      assert.ok(d.ok);
      assert.equal(d.packet.days.length, n);
      assert.equal(S.buildWeeklyProgram(d.packet).length, n);
    }
  }
  const raw = W.encodeWeekly(LARGEST);
  assert.equal(raw.length, W.MAX_WEEKLY_CHARS);
  assert.equal(W.MAX_WEEKLY_CHARS, 21);
  assert.deepEqual(W.decodeWeekly(raw).packet, LARGEST);
});

test("her gün aynı ya da farklı konu seçilebilir", () => {
  const same = { contentVersion: 1, channel: 3, broadcastId: 9, startDate: "2026-12-21", seed: 5, days: Array(7).fill({ topic: 10, questions: 15 }) };
  const raw = W.encodeWeekly(same);
  assert.deepEqual(W.decodeWeekly(raw).packet, same);
  const plans = S.buildWeeklyProgram(same);
  // Aynı konu farklı günlerde farklı sorular verir (gün tohumu ayrı)
  assert.equal(new Set(plans.map((d) => d.questions.map((q) => q.text).join("|"))).size, 7);
});

// ---- Reddetme ----

test("bozuk paketler reddedilir", () => {
  const rng = seededRandom(99);
  let tried = 0;
  let accepted = 0;
  for (let i = 0; i < 200; i++) {
    const p = randomProgram(rng);
    const raw = W.encodeWeekly(p);
    for (let pos = 0; pos < raw.length; pos++) {
      let ch;
      do ch = ALPHABET[Math.floor(rng() * ALPHABET.length)]; while (ch === raw[pos]);
      const bad = raw.slice(0, pos) + ch + raw.slice(pos + 1);
      tried++;
      const d = W.decodeWeekly(bad);
      if (d.ok) {
        accepted++;
        assert.notDeepEqual(d.packet, p);
        // Kabul edilse bile cihaz içeriğine uygun, geçerli bir programdır
        assert.equal(W.validateWeekly(d.packet), null);
      }
    }
  }
  // CRC-8 + kalan bit + sürüm + içerik kontrolü: tek karakter bozulmalarının %99'undan fazlası reddedilir
  // (ggwave'in kendi Reed-Solomon hata düzeltmesi buna ek olarak çalışır)
  assert.ok(accepted / tried < 0.01, `${accepted}/${tried} bozuk paket kabul edildi`);
  console.log(`# tek karakter bozulması: ${tried} denemede ${accepted} kabul (${((accepted / tried) * 100).toFixed(2)}%)`);

  const raw = W.encodeWeekly(LARGEST);
  for (const bad of ["", "   ", "abc", raw.slice(0, -1), raw.slice(1), raw + "0", raw.slice(0, 15), `${raw.slice(0, 5)} ${raw.slice(6)}`,
    `${raw.slice(0, 5)}|${raw.slice(6)}`, `${raw.slice(0, 5)}ş${raw.slice(6)}`, "Y1|7|1|G|1,4,12,2,10,5,5,3,8492|47"]) {
    assert.equal(W.decodeWeekly(bad).ok, false, JSON.stringify(bad));
  }
  assert.equal(W.decodeWeekly(null).ok, false);
  assert.equal(W.decodeWeekly(undefined).ok, false);
  // Y2 günlük paketi W çözücüsünde açılmaz
  const g = encodePacket({ channel: 7, seq: 1, template: "G", params: [1, 4, 12, 2, 10, 5, 5, 3, 8492] });
  assert.equal(W.decodeWeekly(g).ok, false);
  assert.equal(W.decodeWeekly(g).reason, "surum");
  // Rastgele dizgiler
  let random = 0;
  for (let i = 0; i < 20000; i++) {
    const n = [12, 15, 18, 21][i % 4];
    const s = Array.from({ length: n }, () => ALPHABET[Math.floor(rng() * ALPHABET.length)]).join("");
    if (W.decodeWeekly(s).ok) random++;
  }
  assert.ok(random < 20, `${random} rastgele dizgi kabul edildi`);
});

test("geçersiz tarih, konu, gün sayısı ve soru sayısı reddedilir", () => {
  const base = { contentVersion: 1, channel: 7, broadcastId: 1, startDate: "2026-12-21", seed: 1, days: [{ topic: 5, questions: 5 }] };
  const bad = (patch) => ({ ...base, ...patch });
  for (const startDate of ["2026-02-30", "2026-13-01", "2025-12-31", "2037-03-20", "21-12-2026", "2026-1-5", "", "bugün", 20261221, null])
    assert.throws(() => W.encodeWeekly(bad({ startDate })), RangeError, String(startDate));
  assert.equal(W.dateToDayNumber("2028-02-29"), 789); // artık yıl
  assert.equal(W.dateToDayNumber("2027-02-29"), null);
  assert.equal(W.dayNumberToDate(W.dateToDayNumber("2037-03-19")), "2037-03-19");
  for (const topic of [0, -1, 25, 30, 52, 79, 92, 127, 128, 1.5, "5", null])
    assert.throws(() => W.encodeWeekly(bad({ days: [{ topic, questions: 0 }] })), RangeError, String(topic));
  for (const days of [[], Array(2).fill({ topic: 5, questions: 5 }), Array(4).fill({ topic: 5, questions: 5 }), Array(8).fill({ topic: 5, questions: 5 }), "x", null])
    assert.throws(() => W.encodeWeekly(bad({ days })), RangeError);
  for (const questions of [1, 3, 4, 6, 20, -5, 7.5, "5"])
    assert.throws(() => W.encodeWeekly(bad({ days: [{ topic: 5, questions }] })), RangeError, String(questions));
  for (const patch of [{ channel: 256 }, { channel: -1 }, { broadcastId: 65536 }, { seed: 65536 }, { seed: 1.5 }, { contentVersion: 0 }, { contentVersion: 8 }])
    assert.throws(() => W.encodeWeekly(bad(patch)), RangeError, JSON.stringify(patch));
  // Kapasite: okuma konusu soru alamaz, 5 soruluk banka konusu 10 soru alamaz, 4 soruluk fen konusu 5 soru alamaz
  assert.throws(() => W.encodeWeekly(bad({ days: [{ topic: 1, questions: 5 }] })), /yalnızca konu anlatımı/);
  assert.throws(() => W.encodeWeekly(bad({ days: [{ topic: 41, questions: 10 }] })), /0, 5/);
  assert.throws(() => W.encodeWeekly(bad({ days: [{ topic: 80, questions: 5 }] })), /4 soru/);
  assert.doesNotThrow(() => W.encodeWeekly(bad({ days: [{ topic: 80, questions: 0 }] })));
  // Biçimce doğru ama cihazda olmayan konu: paketlenebilir, çözücü "icerik" diye reddeder
  const unknownTopic = W.packWeekly(bad({ days: [{ topic: 30, questions: 5 }] }));
  assert.equal(W.decodeWeekly(unknownTopic).reason, "icerik");
  const overCapacity = W.packWeekly(bad({ days: [{ topic: 41, questions: 15 }] }));
  assert.equal(W.decodeWeekly(overCapacity).reason, "icerik");
  const readingWithQuestions = W.packWeekly(bad({ days: [{ topic: 2, questions: 10 }] }));
  assert.equal(W.decodeWeekly(readingWithQuestions).reason, "icerik");
});

test("bilinmeyen içerik sürümü güvenle reddedilir", () => {
  for (let v = 2; v <= 7; v++) {
    const raw = W.packWeekly({ ...LARGEST, contentVersion: v });
    const d = W.decodeWeekly(raw);
    assert.equal(d.ok, false);
    assert.equal(d.reason, "icerik-surumu");
    assert.throws(() => W.encodeWeekly({ ...LARGEST, contentVersion: v }), /güncelleyin/);
    const r = S.receiveWeekly(S.emptyWeeklyStore(), raw, 255);
    assert.equal(r.status, "red");
    assert.deepEqual(r.store, S.emptyWeeklyStore());
  }
  assert.deepEqual(S.SUPPORTED_CONTENT_VERSIONS, [1]);
});

// ---- Program üretimi ----

test("aynı paket ve aynı öğrenci geçmişi aynı sonucu verir", () => {
  const rng = seededRandom(31);
  for (let i = 0; i < 100; i++) {
    const p = randomProgram(rng, 7);
    const raw = W.encodeWeekly(p);
    const a = S.buildWeeklyProgram(W.decodeWeekly(raw).packet);
    const b = S.buildWeeklyProgram(W.decodeWeekly(raw).packet);
    assert.deepEqual(a, b);
    let levels = S.emptyLevels();
    for (const q of a.flatMap((d) => d.questions).slice(0, 12)) levels = S.recordAnswer(levels, q.skill, true, q.id, 0);
    assert.deepEqual(S.buildWeeklyProgram(p, levels), S.buildWeeklyProgram(structuredClone(p), structuredClone(levels)));
  }
  // Gün tohumları birbirinden ayrı
  const p = { ...LARGEST, days: Array(7).fill({ topic: 12, questions: 15 }) };
  const seeds = p.days.map((_, i) => S.deriveDaySeed(p, i));
  assert.equal(new Set(seeds).size, 7);
  assert.equal(S.deriveDaySeed(p, 3), S.deriveDaySeed(structuredClone(p), 3));
  assert.notEqual(S.deriveDaySeed(p, 0), S.deriveDaySeed({ ...p, seed: p.seed - 1 }, 0));
  assert.throws(() => S.deriveDaySeed(p, 7), RangeError);
});

test("sorular yalnızca seçilen konunun kazanımından gelir, istenen sayıda ve tekrarsız", () => {
  for (const s of SUPPORT) {
    for (const questions of s.allowedCounts) {
      for (let seed = 0; seed < 20; seed++) {
        const p = { contentVersion: 1, channel: 1, broadcastId: seed, startDate: "2026-12-21", seed: seed * 997, days: [{ topic: s.topicNo, questions }] };
        for (const levels of [undefined, S.emptyLevels()]) {
          const [day] = S.buildWeeklyProgram(p, levels);
          assert.equal(day.topic.no, s.topicNo);
          assert.equal(day.questions.length, questions, `${s.topicNo}/${questions}`);
          assert.equal(day.mode, questions ? "soru" : "okuma");
          for (const q of day.questions) {
            assert.equal(q.skill, s.skill, `konu ${s.topicNo}: ${q.skill}`);
            assert.ok(q.text && q.answer !== undefined);
          }
          assert.equal(new Set(day.questions.map((q) => q.text)).size, questions, `konu ${s.topicNo}: tekrar eden soru`);
        }
      }
    }
  }
  // Konu anlatımı her konuda var
  for (const t of TOPICS) assert.ok(t.paragraphs.length >= 3);
});

test("destek tablosu dürüst: soru kaynağı olmayan konular okuma dersi", () => {
  const reading = SUPPORT.filter((s) => s.mode === "okuma").map((s) => s.topicNo);
  assert.deepEqual(reading, [1, 2, 3, 4, 6, 7, 9, 21, 80, 81, 82, 83, 84, 85, 86, 87, 88, 91]);
  assert.equal(SUPPORT.length, 48);
  assert.equal(QUESTION_TOPICS.length, 30);
  for (const s of SUPPORT) {
    if (s.mode === "okuma") assert.deepEqual(s.allowedCounts, [0]);
    else assert.ok(s.allowedCounts.includes(5));
    if (s.source === "banka") assert.ok(s.capacity >= Math.max(...s.allowedCounts));
  }
  // 41: anlatımdaki kod T.4.3.8, sorular kazanım tablosundaki T.4.3.6 (aynı kazanım: eş anlamlılar)
  assert.equal(S.topicSupport(41).skill, "T.4.3.6");
});

test("uyarlanabilir zorlukla uyumlu: seviye soruları değiştirir, kazanım aynı kalır", () => {
  const p = { contentVersion: 1, channel: 7, broadcastId: 2, startDate: "2026-12-21", seed: 42, days: [5, 8, 10, 11, 12].map((topic) => ({ topic, questions: 10 })) };
  const standard = S.buildWeeklyProgram(p);
  for (const difficulty of [1, 3]) {
    const levels = S.emptyLevels();
    for (const s of SUPPORT) levels.skills[s.skill] = { ...S.newSkillLevel(), difficulty };
    const personal = S.buildWeeklyProgram(p, levels);
    for (let d = 0; d < 5; d++) {
      assert.deepEqual(personal[d].slots, standard[d].slots, "standart yuvalar seviyeden bağımsız");
      assert.deepEqual(personal[d].questions.map((q) => q.skill), standard[d].questions.map((q) => q.skill));
      if (d < 4) {
        assert.notDeepEqual(personal[d].questions, standard[d].questions);
        assert.ok(personal[d].questions.every((q) => q.adaptive?.difficulty === difficulty));
      } else assert.deepEqual(personal[d].questions, standard[d].questions, "kesir soruları seviyeyle değişmez");
    }
  }
});

// ---- Cihaz kaydı ----

test("aynı paketin tekrar alınması ilerlemeyi sıfırlamaz", () => {
  // 1. gün 5 soruluk Türkçe, 3. gün okuma dersi
  const program = { ...LARGEST, channel: 7, days: [{ topic: 41, questions: 5 }, { topic: 5, questions: 10 }, { topic: 1, questions: 0 }] };
  const raw = W.encodeWeekly(program);
  let r = S.receiveWeekly(S.emptyWeeklyStore(), raw, 7, 1000);
  assert.equal(r.status, "yeni");
  const id = r.program.id;
  let store = S.recordWeeklyAnswer(r.store, id, 0, 0, true);
  store = S.recordWeeklyAnswer(store, id, 0, 1, false);
  store = S.recordWeeklyAnswer(store, id, 0, 1, true); // ikinci cevap sayılmaz
  store = S.markWeeklyRead(store, id, 2);
  const before = structuredClone(store);
  for (const again of [raw, ` ${raw}\n`]) {
    r = S.receiveWeekly(store, again, 7, 9999);
    assert.equal(r.status, "tekrar");
    assert.equal(r.store, store);
    assert.deepEqual(r.store, before);
  }
  assert.deepEqual(S.weeklyDayStatus(store.programs[id], 0), { total: 5, answered: 2, correct: 1, read: false, done: false });
  assert.equal(S.weeklyDayStatus(store.programs[id], 2).read, true);
  // Kayıt localStorage'dan geri okunabilir
  assert.deepEqual(S.normalizeWeeklyStore(JSON.parse(JSON.stringify(store))), store);
  assert.deepEqual(S.normalizeWeeklyStore({ programs: { x: { raw: "bozuk" } } }), S.emptyWeeklyStore());
  assert.deepEqual(S.normalizeWeeklyStore("çöp"), S.emptyWeeklyStore());
  // Aynı kanal + yayın no ile farklı program: eski ilerleme korunur
  const other = W.encodeWeekly({ ...program, seed: 1 });
  r = S.receiveWeekly(store, other, 7);
  assert.equal(r.status, "cakisma");
  assert.equal(r.store, store);
  // Başka kanal ve bozuk paket kaydı değiştirmez
  assert.equal(S.receiveWeekly(store, raw, 8).status, "red");
  assert.equal(S.receiveWeekly(store, raw.slice(1), 7).status, "red");
  // Seviye kaydı anahtarı: aynı cevap iki kez sayılmaz
  const [day] = S.buildWeeklyProgram(store.programs[id].packet, S.emptyLevels());
  const key = S.weeklyAttemptKey(id, 0, 0, day.questions[0]);
  const once = S.recordAnswer(S.emptyLevels(), day.questions[0].skill, true, key, 1);
  assert.equal(S.recordAnswer(once, day.questions[0].skill, true, key, 2), once);
});

test("tarih yardımcıları: gün tarihi ve bugünün sırası", () => {
  const p = { ...LARGEST, startDate: "2026-12-30", days: LARGEST.days.slice(0, 5) };
  assert.equal(W.weeklyDayDate(p, 0), "2026-12-30");
  assert.equal(W.weeklyDayDate(p, 3), "2027-01-02");
  assert.equal(W.weeklyDayIndex(p, "2026-12-29"), null);
  assert.equal(W.weeklyDayIndex(p, "2027-01-01"), 2);
  assert.equal(W.weeklyDayIndex(p, "2027-01-04"), null);
  assert.equal(W.weeklyDayIndex(p, "geçersiz"), null);
});

// ---- Geriye uyumluluk ----

test("eski G, T, D paketleri ve Y1 biçimi aynen çalışır", () => {
  const PLAN = { channel: 7, seq: 1, template: "G", params: [1, 4, 12, 2, 10, 5, 5, 3, 8492] };
  assert.equal(encodePacket(PLAN), "4$({nM5TQq]y"); // protocol.ts başlığındaki örnek değişmedi
  assert.deepEqual(decodePacket("4$({nM5TQq]y"), { ok: true, packet: PLAN });
  const long = encodePacketLong(PLAN);
  assert.deepEqual(decodePacket(long), { ok: true, packet: PLAN });
  assert.deepEqual(Object.keys(TEMPLATES), ["G", "D", "T"]);
  const t = createLessonPacket({ channel: 3, seq: 9, lessonNo: 12, questionCount: 5, seed: 77 });
  const d = createTopicPacket(3, 9, 41);
  const rng = seededRandom(5);
  for (const packet of [PLAN, t, d]) {
    const raw = encodePacket(packet);
    assert.equal(raw.length, 12);
    assert.equal(W.isWeeklyText(raw), false);
    assert.equal(W.decodeWeekly(raw).ok, false);
    const b = W.decodeBroadcast(raw);
    assert.equal(b.kind, "daily");
    assert.deepEqual(b.result, { ok: true, packet });
    assert.equal(W.decodeBroadcast(encodePacketLong(packet)).kind, "daily");
  }
  assert.equal(readTopic(encodePacket(d), 3).no, 41);
  // Rastgele G paketleri W olarak algılanmaz
  for (let i = 0; i < 1000; i++) {
    const params = TEMPLATES.G.params.map(({ min, max }) => min + Math.floor(rng() * (max - min + 1)));
    if (params[4] + params[5] + params[6] === 0) params[4] = 1;
    const raw = encodePacket({ channel: i & 255, seq: (i * 7) & 255, template: "G", params });
    assert.equal(W.decodeBroadcast(raw).kind, "daily");
  }
  const wb = W.decodeBroadcast(W.encodeWeekly(LARGEST));
  assert.equal(wb.kind, "weekly");
  assert.deepEqual(wb.result.packet, LARGEST);
});

// ---- Gerçek ses (ggwave WASM) ----

test("en büyük W paketi gerçek ggwave ile sese çevrilir ve geri çözülür", async (t) => {
  const { encodeToSamples, decodeSamples } = await import("./wave.ts");
  const raw = W.encodeWeekly(LARGEST);
  for (const rate of [48000, 44100]) {
    const samples = await encodeToSamples(raw, rate);
    const seconds = samples.length / rate;
    t.diagnostic(`${rate} Hz: ${raw.length} karakter (${new TextEncoder().encode(raw).length} bayt) = ${seconds.toFixed(2)} sn (tek tekrar)`);
    console.log(`# ggwave ${rate} Hz: "${raw}" ${raw.length} karakter = ${seconds.toFixed(2)} sn tek tekrar, 3 tekrar + 2×0,5 sn ara = ${(seconds * 3 + 1).toFixed(2)} sn`);
    const decoded = await decodeSamples(samples, rate);
    assert.deepEqual(decoded, [raw]);
    assert.deepEqual(W.decodeWeekly(decoded[0]).packet, LARGEST);
  }
  // Karşılaştırma: 1, 3, 5 günlük paketler
  for (const n of [1, 3, 5]) {
    const r = W.encodeWeekly({ ...LARGEST, days: LARGEST.days.slice(0, n) });
    const s = await encodeToSamples(r, 48000);
    console.log(`# ggwave 48000 Hz: ${n} gün ${r.length} karakter = ${(s.length / 48000).toFixed(2)} sn tek tekrar`);
    assert.deepEqual(await decodeSamples(s, 48000), [r]);
  }
});

test("aynı W paketi iki ardışık ses aktarımında iki kez çözülür ve tek program olarak kaydedilir", async () => {
  const { encodeToSamples, decodeSamples } = await import("./wave.ts");
  const raw = W.encodeWeekly({ ...LARGEST, channel: 7 });
  const rate = 48000;
  const once = await encodeToSamples(raw, rate);
  const gap = new Float32Array(rate / 2); // 0,5 sn sessizlik (sendPacket ile aynı)
  const signal = new Float32Array(gap.length * 3 + once.length * 2);
  signal.set(once, gap.length);
  signal.set(once, gap.length * 2 + once.length);
  // Hafif gürültü: kayıt ya da radyo ortamı
  const noise = seededRandom(11);
  for (let i = 0; i < signal.length; i++) signal[i] += (noise() * 2 - 1) * 0.01;
  const decoded = await decodeSamples(signal, rate);
  assert.deepEqual(decoded, [raw, raw]);
  let store = S.emptyWeeklyStore();
  const statuses = [];
  for (const text of decoded) {
    const r = S.receiveWeekly(store, text, 7, 1);
    statuses.push(r.status);
    store = r.store;
  }
  assert.deepEqual(statuses, ["yeni", "tekrar"]);
  assert.equal(Object.keys(store.programs).length, 1);
});
