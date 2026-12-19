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

const { buildDailyPlan, updateProgress, checkAnswer, diagnose, mathQuestion } = await import("./index.ts");
const { decodePacket, encodePacket } = await import("../protocol.ts");

const packet = (p = {}) => {
  const v = { gun: 12, zorluk: 2, mat: 10, odak: 3, tohum: 8492, ...p };
  return { channel: 7, seq: 1, template: "G", params: [1, 4, v.gun, v.zorluk, v.mat, 5, 5, v.odak, v.tohum] };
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

test("demo paketinin ilk sorusu 35 + 27 (üreteç değişirse yeni tohum seçilmeli)", () => {
  const demo = decodePacket("Y1|7|1|G|1,4,12,2,10,5,5,3,22347|07");
  assert.ok(demo.ok);
  assert.equal(buildDailyPlan(demo.packet)[0].text, "35 + 27 = ?");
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
    const plan = mathOf(buildDailyPlan(packet({ gun: (i % 366) + 1, zorluk, mat: 20, odak: i % 5, tohum: i * 43 })));
    assert.equal(plan.length, 20);
    assert.equal(new Set(plan.map((q) => q.id)).size, 20, "planda tekrar var");
    for (const q of plan) {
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
