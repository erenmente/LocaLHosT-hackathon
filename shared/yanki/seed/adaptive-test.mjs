// Uyarlanabilir zorluk testleri. Paket kurmadan çalışır (Node 22.18+): node shared/yanki/seed/adaptive-test.mjs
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

const {
  buildDailyPlan, buildPersonalPlan, personalizePlan, checkAnswer, diagnose,
  emptyLevels, skillLevel, recordAnswer, normalizeLevels, leveledMathQuestion, LEVELED_SKILLS,
} = await import("./index.ts");
const { MATH_SKILLS } = await import("../content/kazanimlar.ts");
const { decodePacket, encodePacket } = await import("../protocol.ts");

const OPS = ["top", "cik", "carp", "bol"];
const TOP = MATH_SKILLS.top.code;
const CARP = MATH_SKILLS.carp.code;

const packet = (p = {}) => {
  const v = { sinif: 4, gun: 12, zorluk: 2, mat: 10, odak: 3, tohum: 22347, ...p };
  return { channel: 7, seq: 1, template: "G", params: [1, v.sinif, v.gun, v.zorluk, v.mat, 5, 5, v.odak, v.tohum] };
};
const mathOf = (plan) => plan.filter((q) => q.subject === "mat");

/** Seviye kaydı: verilen kazanımlar verilen seviyede */
function levelsWith(entries) {
  let levels = emptyLevels();
  for (const [skill, difficulty] of Object.entries(entries)) {
    levels = { ...levels, skills: { ...levels.skills, [skill]: { ...skillLevel(levels, skill), difficulty } } };
  }
  return levels;
}

/** Aynı kazanıma art arda cevaplar */
function answers(levels, skill, results, prefix = "k") {
  return results.reduce((l, ok, i) => recordAnswer(l, skill, ok, `${prefix}-${skill}-${i}`, 1000 + i), levels);
}

// ---- Seviye kuralları ----

test("yeni öğrenci her kazanımda kolay seviyeden başlar", () => {
  const s = skillLevel(emptyLevels(), TOP);
  assert.deepEqual(s, { difficulty: 1, correctStreak: 0, wrongStreak: 0, totalCorrect: 0, totalWrong: 0, lastAttemptAt: 0 });
  assert.equal(skillLevel(undefined, "F.4.2.1.1").difficulty, 1);
});

test("yeni öğrenci art arda 3 doğruyla kolaydan ortaya, 3 doğru daha ile zora çıkar", () => {
  const three = answers(emptyLevels(), TOP, [true, true, true]);
  assert.equal(skillLevel(three, TOP).difficulty, 2);
  const six = answers(emptyLevels(), TOP, Array(6).fill(true));
  assert.equal(skillLevel(six, TOP).difficulty, 3);
  // Kolayda yanlışlar seviyeyi daha aşağı indirmez
  assert.equal(skillLevel(answers(emptyLevels(), TOP, [false, false, false]), TOP).difficulty, 1);
});

/** Orta seviyeden başlayan kayıt: yükselme ve düşme kurallarını birlikte sınamak için */
const MID = () => levelsWith({ [TOP]: 2, [CARP]: 2 });

test("art arda 3 doğru seviyeyi yükseltir ve serileri sıfırlar", () => {
  const two = answers(MID(), TOP, [true, true]);
  assert.equal(skillLevel(two, TOP).difficulty, 2);
  assert.equal(skillLevel(two, TOP).correctStreak, 2);
  const three = answers(MID(), TOP, [true, true, true]);
  assert.deepEqual(skillLevel(three, TOP), { difficulty: 3, correctStreak: 0, wrongStreak: 0, totalCorrect: 3, totalWrong: 0, lastAttemptAt: 1002 });
});

test("art arda 2 yanlış seviyeyi düşürür ve serileri sıfırlar", () => {
  const one = answers(MID(), TOP, [false]);
  assert.equal(skillLevel(one, TOP).difficulty, 2);
  const two = answers(MID(), TOP, [false, false]);
  assert.deepEqual(skillLevel(two, TOP), { difficulty: 1, correctStreak: 0, wrongStreak: 0, totalCorrect: 0, totalWrong: 2, lastAttemptAt: 1001 });
});

test("doğru cevap yanlış serisini, yanlış cevap doğru serisini sıfırlar", () => {
  const l = answers(MID(), TOP, [true, true, false, true, true, false, false]);
  // 2 doğru, yanlış (seri bozulur), 2 doğru, 2 yanlış → seviye 1
  assert.equal(skillLevel(l, TOP).difficulty, 1);
  const m = answers(MID(), TOP, [false, true, false, true, true, true]);
  assert.equal(skillLevel(m, TOP).difficulty, 3);
  assert.equal(skillLevel(m, TOP).totalWrong, 2);
});

test("seviye 1'in altına ve 3'ün üstüne çıkmaz", () => {
  const high = answers(MID(), TOP, Array(12).fill(true));
  assert.equal(skillLevel(high, TOP).difficulty, 3);
  assert.equal(skillLevel(high, TOP).totalCorrect, 12);
  const low = answers(MID(), TOP, Array(12).fill(false));
  assert.equal(skillLevel(low, TOP).difficulty, 1);
  assert.equal(skillLevel(low, TOP).totalWrong, 12);
});

test("farklı kazanımlar birbirini etkilemez", () => {
  let l = answers(MID(), TOP, [true, true, true]);
  l = answers(l, CARP, [false, false]);
  assert.equal(skillLevel(l, TOP).difficulty, 3);
  assert.equal(skillLevel(l, CARP).difficulty, 1);
  assert.equal(skillLevel(l, MATH_SKILLS.cik.code).difficulty, 1);
  assert.equal(skillLevel(l, TOP).totalWrong, 0);
});

test("aynı cevap iki kez işlenmez; girdi nesnesi değişmez", () => {
  const before = emptyLevels();
  const once = recordAnswer(before, TOP, true, "paket#0#mat-top-35-27", 5);
  const twice = recordAnswer(once, TOP, true, "paket#0#mat-top-35-27", 6);
  assert.equal(twice, once);
  assert.equal(skillLevel(twice, TOP).totalCorrect, 1);
  assert.deepEqual(before, emptyLevels());
});

test("eski ya da bozuk seviye kaydı sorunsuz yüklenir", () => {
  assert.deepEqual(normalizeLevels(undefined), emptyLevels());
  assert.deepEqual(normalizeLevels("bozuk"), emptyLevels());
  const l = normalizeLevels({ skills: { [TOP]: { difficulty: 7, correctStreak: -1, totalCorrect: 4 }, x: 5 }, processed: ["a", 3] });
  assert.deepEqual(l, {
    skills: { [TOP]: { difficulty: 1, correctStreak: 0, wrongStreak: 0, totalCorrect: 4, totalWrong: 0, lastAttemptAt: 0 } },
    processed: ["a"],
  });
});

// ---- Kişisel plan ----

test("kayıt verilmezse (öğretmen önizlemesi) standart plan; yeni öğrencide dört işlem kolaydan başlar", () => {
  for (const raw of ["daBfunQwbO6L", "Y1|7|1|G|1,4,12,2,10,5,5,3,22347|07"]) {
    const demo = decodePacket(raw);
    assert.ok(demo.ok, raw);
    const standard = buildDailyPlan(demo.packet);
    assert.equal(standard[0].text, "35 + 27 = ?");
    assert.deepEqual(buildDailyPlan(demo.packet, {}, null), standard);
    const { questions, slots } = buildPersonalPlan(demo.packet, {}, emptyLevels());
    assert.deepEqual(slots, standard, "yuvalar standart kalır");
    const leveled = questions.filter((q) => q.subject === "mat" && LEVELED_SKILLS[q.skill]);
    assert.ok(leveled.length > 0);
    assert.ok(leveled.every((q) => q.adaptive?.difficulty === 1), "dört işlem soruları kolay");
    // Türkçe ve fen değişmez
    const others = (plan) => plan.filter((q) => q.subject !== "mat");
    assert.deepEqual(others(questions), others(standard));
  }
});

test("aynı tohum ve aynı profil aynı planı verir, ses üzerinden de", () => {
  const levels = levelsWith({ [TOP]: 3, [CARP]: 1 });
  const a = buildDailyPlan(packet(), {}, levels);
  const viaSound = decodePacket(encodePacket(packet()));
  assert.deepEqual(buildDailyPlan(viaSound.packet, {}, structuredClone(levels)), a);
  assert.deepEqual(buildDailyPlan(packet(), {}, levels), a);
  // Kayıt zamanı soru üretimini etkilemez
  const later = structuredClone(levels);
  later.skills[TOP].lastAttemptAt = 999999;
  assert.deepEqual(buildDailyPlan(packet(), {}, later), a);
});

test("aynı paket farklı profillerde farklı zorlukta sorular verir", () => {
  const standard = mathOf(buildDailyPlan(packet()));
  const easy = mathOf(buildDailyPlan(packet(), {}, levelsWith({ [TOP]: 1, [CARP]: 1, [MATH_SKILLS.cik.code]: 1, [MATH_SKILLS.bol.code]: 1 })));
  const hard = mathOf(buildDailyPlan(packet(), {}, levelsWith({ [TOP]: 3, [CARP]: 3, [MATH_SKILLS.cik.code]: 3, [MATH_SKILLS.bol.code]: 3 })));
  assert.notDeepEqual(easy, standard);
  assert.notDeepEqual(hard, standard);
  assert.deepEqual(standard.map((q) => q.skill), easy.filter((q) => !q.review).map((q) => q.skill));
  assert.deepEqual(standard.map((q) => q.skill), hard.map((q) => q.skill));
  assert.ok(easy.filter((q) => q.math).every((q) => q.adaptive?.difficulty === 1));
  assert.ok(hard.filter((q) => q.adaptive).length === standard.filter((q) => q.math).length);
  assert.ok(hard.filter((q) => q.adaptive).every((q) => q.adaptive.difficulty === 3 && q.text.length > 60));
});

test("öğretmenin seçtiği konunun dışına çıkılmaz (rastgele paket ve profillerle)", () => {
  for (let i = 0; i < 400; i++) {
    const p = packet({ gun: (i % 366) + 1, zorluk: (i % 3) + 1, mat: (i % 20) + 1, odak: i % 5, tohum: i * 97 });
    const standard = buildDailyPlan(p);
    const skills = new Set(mathOf(standard).map((q) => q.skill));
    const levels = levelsWith(Object.fromEntries(OPS.map((op, k) => [MATH_SKILLS[op].code, ((i + k) % 3) + 1])));
    // Plan dışı bir kazanımda zorlanan öğrenci: o kazanımdan tekrar gelmemeli
    const weakOutside = answers(levels, "M.4.1.7.2", [false, false, false]);
    for (const l of [levels, weakOutside]) {
      const personal = buildDailyPlan(p, {}, l);
      assert.ok(mathOf(personal).every((q) => skills.has(q.skill)), `paket ${i}`);
      assert.deepEqual(personal.filter((q) => q.subject !== "mat"), standard.filter((q) => q.subject !== "mat"));
      assert.equal(personal.filter((q) => !q.review).length, standard.length);
      assert.equal(new Set(personal.map((q) => q.id)).size, personal.length, "planda tekrar var");
    }
  }
});

test("zorlanılan kazanıma daha fazla ağırlık: plandaki en zayıf kazanımdan 3 tekrar sorusu", () => {
  const weakCarp = answers(emptyLevels(), CARP, [false, false, true, false]);
  assert.equal(skillLevel(weakCarp, CARP).difficulty, 1);
  const plan = buildDailyPlan(packet(), {}, weakCarp);
  const extra = plan.filter((q) => q.review);
  assert.equal(extra.length, 3);
  assert.ok(extra.every((q) => q.skill === CARP && q.adaptive?.difficulty === 1));
  assert.equal(mathOf(plan).filter((q) => q.skill === CARP).length, 8); // 5 ortak + 3 tekrar
  // Toplama odaklı iki soruluk planda (toplama, çıkarma) çarpma tekrarı gelmez, çıkarma tekrarı gelir
  const small = packet({ mat: 2, odak: 1 });
  assert.deepEqual(mathOf(buildDailyPlan(small)).map((q) => q.skill).sort(), [TOP, MATH_SKILLS.cik.code].sort());
  assert.equal(buildDailyPlan(small, {}, weakCarp).filter((q) => q.review).length, 0);
  const weakCik = answers(emptyLevels(), MATH_SKILLS.cik.code, [false, false, false]);
  const cikReview = buildDailyPlan(small, {}, weakCik).filter((q) => q.review);
  assert.deepEqual(cikReview.map((q) => q.skill), Array(3).fill(MATH_SKILLS.cik.code));
});

test("yeni seviye yalnızca sonraki sorulara uygulanır, çözülmüş sorular değişmez", () => {
  const p = packet({ odak: 1 });
  const { questions, slots } = buildPersonalPlan(p, {}, emptyLevels());
  const hard = levelsWith({ [TOP]: 3 });
  const from = 3;
  const next = personalizePlan(slots, hard, questions, from);
  assert.deepEqual(next.slice(0, from), questions.slice(0, from));
  const laterTop = next.slice(from).filter((q) => q.skill === TOP);
  assert.ok(laterTop.length > 0 && laterTop.every((q) => q.adaptive?.difficulty === 3));
  assert.deepEqual(next.slice(from).filter((q) => q.skill !== TOP), questions.slice(from).filter((q) => q.skill !== TOP));
  assert.deepEqual(personalizePlan(slots, hard, questions, from), next, "deterministik");
  // Seviye ortaya dönerse kalan sorular standart soruya döner
  assert.deepEqual(personalizePlan(slots, emptyLevels(), next, from), questions);
});

// ---- Seviyeli soru üreteçleri: 1000 tohum ----

/** Motordan bağımsız hesap: "35 + 7", "(1200 − 300) − 300", "120 ÷ 4 × 6" */
function evaluate(expr) {
  const js = expr.replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-");
  assert.match(js, /^[\d\s+\-*/()]+$/, expr);
  return Function(`"use strict"; return (${js});`)();
}

/** Seviye 2 (mevcut serbest cevaplı soru) metnindeki işlemi çözer */
function solve(text) {
  const [, a, sign, b] = text.match(/^(\d+) ([+−×÷]) (\d+) = \?$/);
  const [x, y] = [Number(a), Number(b)];
  return { "+": x + y, "−": x - y, "×": x * y, "÷": x / y }[sign];
}

test("her matematik kazanımı ve her seviye için 1000 tohum: doğru cevap, farklı seçenekler, eksiksiz ipuçları", (t) => {
  let checked = 0;
  for (const op of OPS) {
    for (const difficulty of [1, 2, 3]) {
      const texts = new Set();
      for (let seed = 0; seed < 1000; seed++) {
        const q = leveledMathQuestion(op, difficulty, seed);
        const where = `${op} seviye ${difficulty} tohum ${seed}: ${q.text}`;
        assert.deepEqual(leveledMathQuestion(op, difficulty, seed), q, `${where} (tekrarlanabilir değil)`);
        assert.equal(q.skill, MATH_SKILLS[op].code, where);
        assert.equal(LEVELED_SKILLS[q.skill], op);
        texts.add(q.text);
        if (difficulty === 2) {
          // Mevcut standart soru: serbest cevap, hata teşhisi diagnose.ts'te
          assert.equal(q.adaptive, undefined, where);
          assert.equal(q.answer, String(solve(q.text)), where);
          assert.equal(diagnose(q, q.answer), null, where);
          checked++;
          continue;
        }
        const value = evaluate(q.adaptive.expr);
        assert.equal(q.adaptive.difficulty, difficulty, where);
        assert.ok(Number.isInteger(value) && value > 0 && value <= 9999, where);
        assert.equal(q.answer, String(value), where);
        // İşlemdeki her sayı soru metninde görünür (cevap metinden bulunabilir)
        const inText = q.text.match(/\d+/g).map(Number);
        for (const n of q.adaptive.expr.match(/\d+/g).map(Number)) assert.ok(inText.includes(n), `${where} (${n} metinde yok)`);
        const ops = (q.adaptive.expr.match(/[+−×÷]/g) ?? []).length;
        assert.equal(ops, difficulty === 1 ? 1 : 2, `${where} işlem sayısı`);
        assert.equal(q.choices.length, 4, where);
        assert.equal(new Set(q.choices).size, 4, `${where} seçenekler farklı değil`);
        assert.ok(q.choices.every((c) => /^[1-9]\d*$/.test(c)), `${where} seçenek pozitif sayı değil`);
        assert.deepEqual(q.choices.filter((c) => checkAnswer(q, c)), [q.answer], where);
        assert.equal(Object.keys(q.choiceHints).length, 3, where);
        for (const c of q.choices.filter((x) => x !== q.answer)) {
          const hint = q.choiceHints[c];
          assert.ok(hint?.trim().length > 10, `${where} ${c} ipucu yok`);
          assert.ok(!/undefined|NaN|null/.test(hint), `${where} ${hint}`);
          assert.ok(!hint.match(/\d+/g)?.includes(q.answer), `${where} ipucu cevabı veriyor: ${hint}`);
          assert.equal(diagnose(q, c)?.hint, hint, where);
        }
        checked++;
      }
      // Kolay toplama/çıkarma/çarpma/bölme uzayları küçük olsa da yeterince çeşit olmalı
      assert.ok(texts.size >= [30, 100, 400][difficulty - 1], `${op} seviye ${difficulty}: yalnız ${texts.size} farklı soru`);
    }
  }
  t.diagnostic(`${checked} soru kontrol edildi`);
});

test("seviyeler gerçekten farklı zorlukta: kolay küçük ve tek işlem, zor iki aşamalı problem", () => {
  const avgMax = (op, d) => {
    let sum = 0;
    for (let seed = 0; seed < 300; seed++) {
      const q = leveledMathQuestion(op, d, seed);
      sum += Math.max(...(q.adaptive?.expr ?? q.text).match(/\d+/g).map(Number));
    }
    return sum / 300;
  };
  for (const op of OPS) {
    assert.ok(avgMax(op, 1) < avgMax(op, 2), `${op}: kolay sayılar ortadan küçük olmalı`);
    for (let seed = 0; seed < 300; seed++) {
      const easy = leveledMathQuestion(op, 1, seed);
      const hard = leveledMathQuestion(op, 3, seed);
      assert.match(easy.text, /^\d+ [+−×÷] \d+ = \?$/, "kolay soru kısa ve tek işlem");
      assert.ok(easy.text.match(/\d+/g).every((n) => Number(n) < 100), easy.text);
      assert.ok(hard.text.length > 60 && /\?$/.test(hard.text), hard.text);
      assert.equal((hard.adaptive.expr.match(/[+−×÷]/g) ?? []).length, 2, hard.text);
    }
  }
});
