// Öğrenme motoru testleri. Paket kurmadan çalışır (Node 22.18+): node shared/yanki/seed/test.mjs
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

const { olcme, buildDailyPlan, updateProgress, checkAnswer, diagnose, mathQuestion } = await import("./index.ts");
const { ureticiler } = await import("./kesirler.ts");
const { QUESTION_BANK, validateBank } = await import("../content/banka.ts");
const { decodePacket, encodePacket } = await import("../protocol.ts");
const { createLessonPacket, LESSONS } = await import("../lessons.ts");
const { buildLesson, kazanimBul } = await import("./index.ts");
const { TOPICS, createTopicPacket, readTopic } = await import("../topics/index.ts");
const { KAZANIMLAR } = await import("./kazanimlar.ts");

test("katalog her kayıt için tek bir açıklama içerir, soru üretmez", () => {
  assert.equal(TOPICS.length, KAZANIMLAR.length);
  assert.equal(new Set(TOPICS.map(t => t.skill)).size, TOPICS.length);
  for (const entry of KAZANIMLAR) {
    const t = TOPICS.find(item => item.no === entry.no);
    assert.ok(t, entry.kod);
    assert.equal(t.subject, entry.ders);
    assert.equal(t.skill, t.no === 41 ? "T.4.3.8" : entry.kod);
    assert.ok(t.title.trim() && t.paragraphs.length >= 3);
    assert.ok(t.paragraphs.every(p => p.trim() && !p.includes("?")), t.title);
    const packet = createTopicPacket(7, 255, t.no);
    const raw = encodePacket(packet);
    assert.equal(raw.length, 12);
    assert.deepEqual(readTopic(raw, 7), t);
    assert.equal(readTopic(raw, 8), null);
    assert.deepEqual(buildDailyPlan(packet), []);
    assert.equal(buildLesson(raw, 7), null);
  }
});

test("konu alıcısı bozuk, bilinmeyen ve farklı sürümdeki paketleri açmaz", () => {
  assert.throws(() => createTopicPacket(256, 0, 12), RangeError);
  assert.throws(() => createTopicPacket(1, -1, 12), RangeError);
  assert.throws(() => createTopicPacket(1, 0, 255), RangeError);
  assert.equal(readTopic("eksik", 7), null);
  assert.equal(readTopic("daBfunQwbO6L", 7), null);
  assert.equal(readTopic("0001I:Z19WOq", 7), null);
  for (const params of [[1, 4, 255], [2, 4, 12], [1, 3, 12]]) {
    assert.equal(readTopic(encodePacket({ channel: 7, seq: 1, template: "D", params }), 7), null);
  }
});

const packet = (p = {}) => {
  const v = { sinif: 4, gun: 12, zorluk: 2, mat: 10, odak: 3, tohum: 8492, ...p };
  return { channel: 7, seq: 1, template: "G", params: [1, v.sinif, v.gun, v.zorluk, v.mat, 5, 5, v.odak, v.tohum] };
};
const mathOf = (plan) => plan.filter((q) => q.subject === "mat");
const type = (op, a, b, given) => diagnose(mathQuestion(op, a, b), String(given))?.errorType ?? null;

/** Cevabı motordan bağımsız olarak, ekranda görünen metinden hesaplar */
function solve(text) {
  const [, a, sign, b] = text.match(/^(\d+) ([+−×÷]) (\d+) = \?$/);
  const [x, y] = [Number(a), Number(b)];
  return { "+": x + y, "−": x - y, "×": x * y, "÷": x / y }[sign];
}

test("35 + 27 = 52: elde ipucu ve ara soru", () => {
  const d = diagnose(mathQuestion("top", 35, 27), "52");
  assert.equal(d.errorType, "elde");
  assert.match(d.hint, /5 \+ 7 = 12/);
  assert.equal(d.stepQuestion.answer, "1");
  assert.ok(checkAnswer(d.stepQuestion, "1"));
});

test("bilinen hatalar doğru teşhis ediliyor", () => {
  assert.equal(type("top", 35, 27, 512), "elde-yazma");
  assert.equal(type("top", 35, 27, 26), "basamak");
  assert.equal(type("top", 35, 27, 8), "islem");
  assert.equal(type("top", 187, 256, 333), "elde"); // iki elde de unutulmuş (443)
  assert.equal(type("top", 187, 256, 343), "elde"); // yalnızca yüzlere giden elde
  assert.equal(type("top", 187, 256, 433), "elde"); // yalnızca onlara giden elde
  assert.equal(type("cik", 42, 17, 35), "onluk-bozma");
  assert.equal(type("cik", 523, 148, 425), "onluk-bozma"); // doğrusu 375
  assert.equal(type("cik", 523, 148, 385), "onluk-eksiltme");
  assert.equal(type("carp", 7, 8, 48), "carpim-tablosu");
  assert.equal(type("carp", 7, 8, 63), "carpim-tablosu");
  assert.equal(type("carp", 24, 3, 62), "elde"); // doğrusu 72
  assert.equal(type("carp", 34, 12, 102), "basamak-kaydirma"); // doğrusu 408
  assert.equal(type("bol", 56, 8, 6), "bolme-yakin");
});

test("doğru, anlamsız ve nedeni bilinmeyen cevapta teşhis yok", () => {
  for (const given of ["62", " 062 ", "", "abc", "999", "-62", "6.2"]) assert.equal(type("top", 35, 27, given), null);
});

test("cevap yazımı esnek kabul ediliyor", () => {
  const q = mathQuestion("top", 1200, 34);
  assert.ok(checkAnswer(q, "1.234") && checkAnswer(q, " 1234 ") && checkAnswer(q, "01234"));
  assert.ok(!checkAnswer(q, "") && !checkAnswer(q, "12.34") && !checkAnswer(q, "1235"));
});

test("aynı paket aynı planı verir; gün ya da tohum değişince plan değişir", () => {
  const plan = buildDailyPlan(packet());
  const viaSound = decodePacket(encodePacket(packet()));
  assert.deepEqual(buildDailyPlan(viaSound.packet), plan);
  assert.equal(mathOf(plan).length, 10);
  assert.notDeepEqual(buildDailyPlan(packet({ gun: 13 })), plan);
  assert.notDeepEqual(buildDailyPlan(packet({ gun: 11, tohum: 8493 })), plan);
});

test("ders içeriği önce, alıştırmalar sonra gelir ve eksik PDF için yerel not kullanılır", () => {
  for (const lesson of LESSONS) {
    assert.equal(kazanimBul(lesson.no).kod, lesson.skill);
    const input = { channel: 7, seq: 1, lessonNo: lesson.no, questionCount: 5, seed: 42 };
    const raw = encodePacket(createLessonPacket(input));
    assert.equal(buildLesson(raw, 8), null);
    assert.equal(buildLesson(raw.slice(1), 7), null);
    assert.equal(buildLesson(encodePacket(packet()), 7), null);
    const offline = buildLesson(raw, 7);
    assert.deepEqual(offline.steps.map(s => s.kind), ["lesson", "practice"]);
    assert.equal(offline.steps[0].content.kind, "notes");
    assert.ok(offline.steps[0].content.notes.length > 0);
    const local = buildLesson(raw, 7, [lesson.pdf]);
    assert.equal(local.steps[0].content.path, lesson.pdf);
    assert.deepEqual(local.steps[1], offline.steps[1]);
    assert.equal(local.steps[1].questions.length, 5);
    for (const change of [{channel: 256}, {seq: -1}, {lessonNo: 17}, {questionCount: 21}, {seed: 0.5}])
      assert.throws(() => createLessonPacket({ ...input, ...change }), RangeError);
  }
});

test("T paketi iki kesir dersinde de kodlama ve çözme sonrası aynı alıştırmaları üretir", () => {
  for (const [no, skill] of [[12, "M.4.1.6.1"], [16, "M.4.1.6.2"]]) {
    for (const [count, seed] of [[1, 0], [5, 22347], [20, 65535]]) {
      const p = { channel: 7, seq: 1, template: "T", params: [1, 4, no, count, seed] };
      const decoded = decodePacket(encodePacket(p));
      assert.ok(decoded.ok);
      assert.deepEqual(decoded.packet, p);
      const plan = buildDailyPlan(p);
      assert.equal(plan.length, count);
      assert.ok(plan.every((q) => q.subject === "mat" && q.skill === skill && !q.review));
      assert.equal(new Set(plan.map((q) => q.text)).size, count);
      assert.deepEqual(buildDailyPlan(decoded.packet, { [skill]: { total: 5, correct: 0 } }), plan);
      const other = buildDailyPlan({ ...p, params: [1, 4, no, count, seed ^ 1] });
      assert.notDeepEqual(other.map((q) => q.text), plan.map((q) => q.text));
    }
  }
});

test("geçersiz veya desteklenmeyen T paketi başka bir konudan soru getirmez", () => {
  for (const params of [
    [1, 4, 12, 5], [2, 4, 12, 5, 0], [1, 3, 12, 5, 0], [1, 4, 13, 5, 0],
    [1, 4, 16, 0, 0], [1, 4, 12, 21, 0], [1, 4, 16, 1.5, 0],
    [1, 4, 12, 5, -1], [1, 4, 16, 5, 65536],
  ]) {
    assert.deepEqual(buildDailyPlan({ channel: 7, seq: 1, template: "T", params }), []);
  }
});

test("demo paketinin ilk sorusu 35 + 27 (üreteç değişirse yeni tohum seçilmeli)", () => {
  const demo = decodePacket("daBfunQwbO6L"); // kanal 7, paket 1, G 1,4,12,2,10,5,5,3,22347
  assert.ok(demo.ok);
  assert.equal(buildDailyPlan(demo.packet)[0].text, "35 + 27 = ?");
});

test("sınıf: alt sınıfta sayılar küçülür, üst sınıfta büyür, soru sayısı değişmez", () => {
  const average = (sinif, zorluk, odak) => {
    let sum = 0;
    for (let tohum = 0; tohum < 100; tohum++) {
      const plan = mathOf(buildDailyPlan(packet({ sinif, zorluk, odak, tohum })));
      assert.equal(plan.length, 10);
      const ops = plan.filter((q) => q.math);
      sum += ops.reduce((s, q) => s + Math.max(q.math.a, q.math.b), 0) / ops.length;
    }
    return sum / 100;
  };
  for (let odak = 0; odak <= 4; odak++) {
    for (const zorluk of [1, 2, 3]) assert.ok(average(3, zorluk, odak) < average(4, zorluk, odak), `3. sınıf ${zorluk} ${odak}`);
    for (const zorluk of [1, 2]) assert.ok(average(5, zorluk, odak) > average(4, zorluk, odak), `5. sınıf ${zorluk} ${odak}`);
  }
});

test("odak: soruların yarısı çarpma", () => {
  assert.equal(buildDailyPlan(packet()).filter((q) => q.math?.op === "carp").length, 5);
});

test("kişisel tekrar ortak soruları değiştirmez", () => {
  const common = buildDailyPlan(packet());
  let progress = {};
  for (const ok of [true, true, false, false, false])
    progress = updateProgress(progress, mathQuestion("carp", 7, 8), ok); // çarpma %40
  const personal = buildDailyPlan(packet(), progress);
  const extra = personal.filter((q) => q.review);
  assert.equal(extra.length, 3);
  assert.ok(extra.every((q) => q.math.op === "carp"));
  assert.deepEqual(personal.filter((q) => !q.review), common);
  assert.equal(new Set(personal.map((q) => q.id)).size, personal.length);
});

test("ara soru ilerlemeye sayılmaz, eski ilerleme nesnesi değişmez", () => {
  const before = {};
  const q = mathQuestion("top", 35, 27);
  assert.equal(updateProgress(before, diagnose(q, "52").stepQuestion, true), before);
  assert.deepEqual(updateProgress(before, q, false), { "M.4.1.2.1": { correct: 0, total: 1 } });
  assert.deepEqual(before, {});
});

test("toplu kontrol: üretilen her soru doğru, sınırlar içinde ve tekrarsız", (t) => {
  let questions = 0;
  let diagnosed = 0;
  for (let i = 0; i < 1500; i++) {
    const zorluk = (i % 3) + 1;
    const sinif = (i % 8) + 1;
    const plan = mathOf(buildDailyPlan(packet({ sinif, gun: (i % 366) + 1, zorluk, mat: 20, odak: i % 5, tohum: i * 43 })));
    assert.equal(plan.length, 20);
    assert.equal(new Set(plan.map((q) => q.id)).size, 20, "planda tekrar var");
    for (const q of plan.filter((x) => x.math)) {
      questions++;
      const correct = solve(q.text);
      assert.ok(Number.isInteger(correct) && correct > 0 && correct <= 9999, q.text);
      assert.equal(q.answer, String(correct), q.text);
      assert.equal(diagnose(q, q.answer), null);
      const near = [1, 10, 100, 1000].flatMap((n) => [correct - n, correct + n]);
      for (const given of near) {
        const d = diagnose(q, String(given));
        if (!d) continue;
        diagnosed++;
        assert.ok(!/undefined|NaN|null/.test(d.hint + (d.stepQuestion?.text ?? "")), `${q.text} ${given}: ${d.hint}`);
        if (d.stepQuestion) assert.match(d.stepQuestion.answer, /^\d+$/);
        // Toplama ve çıkarmada ipucu cevabı ele vermemeli. 20'den küçük cevaplar
        // ipucundaki rakam ve basamak toplamlarıyla rastlantıyla aynı olabilir.
        if ((q.math.op === "top" || q.math.op === "cik") && correct >= 20)
          assert.ok(!d.hint.match(/\d+/g)?.includes(q.answer), `${q.text} → ${d.hint}`);
      }
    }
  }
  t.diagnostic(`${questions} soru ve ${diagnosed} teşhis kontrol edildi`);
});

test("odak yoksa kesirler de gelir, odak varken gelmez", () => {
  const fractions = (odak) => mathOf(buildDailyPlan(packet({ odak }))).filter((q) => q.skill in ureticiler);
  assert.equal(fractions(0).length, 2);
  assert.equal(fractions(3).length, 0);
});

test("ölçme: her kazanımda 1000 düz metin soru, cevaplar metinden doğrulanır", () => {
  assert.equal(olcme.test1000(), Object.keys(olcme.ureticiler).length * 1000);
});

test("kesirde zayıf çocuğa kesir tekrarı gelir", () => {
  const q = ureticiler["M.4.1.7.1"](42);
  let progress = {};
  for (const ok of [true, false, false]) progress = updateProgress(progress, q, ok);
  const extra = buildDailyPlan(packet(), progress).filter((x) => x.review);
  assert.deepEqual(extra.map((x) => x.skill), Array(3).fill("M.4.1.7.1"));
});

/** "2 tam 3/7", "5/9" ya da "60" → [pay, payda]. Kesirler tam sayılarla karşılaştırılır, yuvarlama hatası olmaz. */
function fraction(s) {
  const [, whole, top, bottom] = s.match(/^(?:(\d+) tam )?(\d+)(?:\/([1-9]\d*))?$/);
  const d = Number(bottom ?? 1);
  return [Number(whole ?? 0) * d + Number(top), d];
}
const compare = (x, y) => x[0] * y[1] - y[0] * x[1];

/** Seçenek, ekranda görünen soruya göre doğru mu? Üretecin iç değerleri kullanılmaz. */
function isRight(q, choice) {
  const inText = (q.text.match(/\d+\/\d+/g) ?? []).map(fraction);
  if (q.skill === "M.4.1.6.1") {
    const bars = q.text.split("\n")[1];
    const shaded = bars.match(/■/g).length;
    return q.text.includes("tam sayılı") === choice.includes(" tam ") && compare(fraction(choice), [shaded, bars.indexOf("]") - 1]) === 0;
  }
  if (q.skill === "M.4.1.6.2" || q.skill === "M.4.1.6.4") {
    const list = choice.split(" < ").map(fraction);
    const sameSet = inText.every((x) => list.some((y) => compare(x, y) === 0));
    return list.length === 3 && sameSet && compare(list[0], list[1]) < 0 && compare(list[1], list[2]) < 0;
  }
  if (q.skill === "M.4.1.6.3") {
    const [total, top, bottom] = q.text.match(/\d+/g).map(Number);
    return Number(choice) * bottom === total * top;
  }
  const [[a, d], [b, d2]] = inText;
  assert.equal(d, d2, "paydalar eşit olmalı");
  return compare(fraction(choice), [/−|sildi/.test(q.text) ? a - b : a + b, d]) === 0;
}

test("kesirler: her kazanımda 1000 soru, tek doğru seçenek ve her yanlışa ipucu", () => {
  for (const [code, generate] of Object.entries(ureticiler)) {
    for (let seed = 0; seed < 1000; seed++) {
      const q = generate(seed);
      const where = `${code} tohum ${seed}`;
      assert.deepEqual(generate(seed), q, where);
      assert.equal(q.skill, code);
      assert.equal(new Set(q.choices.map((c) => c.split(" < ").map((s) => { const [p, d] = fraction(s); return p / d; }).join())).size, 4, where);
      assert.deepEqual(q.choices.filter((c) => isRight(q, c)), [q.answer], where);
      assert.ok(checkAnswer(q, q.answer), where);
      for (const c of q.choices.filter((x) => x !== q.answer)) {
        assert.ok(!checkAnswer(q, c), where);
        assert.ok(diagnose(q, c)?.hint, where);
      }
    }
  }
});

test("öğretmen cümlesi forma çevrilir, model bozuk veri verse de form protokole uyar", async () => {
  const { toPlanForm } = await import("../content/plan-istemi.ts");
  const { aciklama, ...form } = toPlanForm("on matematik beş fen sorusu, çıkarma ağırlıklı", { odak: "toplama", zorluk: "kolay" });
  assert.deepEqual(form, { sinif: 4, zorluk: 1, mat: 10, turkce: 0, fen: 5, odak: 2 });
  assert.match(aciklama, /10 matematik, 5 fen.*çıkarma/);
  const broken = [null, "x", [], { odak: 9, zorluk: "uzman" }];
  for (const text of ["", "0 soru", "99 matematik 99 fen", "sadece fen", "matematik yok, fen yok, türkçe yok"])
    for (const model of broken) {
      const p = toPlanForm(text, model);
      const params = [1, p.sinif, 1, p.zorluk, p.mat, p.turkce, p.fen, p.odak, 1];
      assert.ok(decodePacket(encodePacket({ channel: 7, seq: 1, template: "G", params })).ok, text);
    }
});

test("soru bankası: yalnızca doğru seçenek kabul edilir, her yanlışa ipucu var", () => {
  assert.deepEqual(validateBank(), []);
  for (const q of [...QUESTION_BANK.turkce, ...QUESTION_BANK.fen]) {
    assert.deepEqual(q.choices.filter((c) => checkAnswer(q, c)), [q.answer], q.id);
    for (const c of q.choices.filter((x) => x !== q.answer)) assert.ok(diagnose(q, c)?.hint, `${q.id}: ${c}`);
  }
});
