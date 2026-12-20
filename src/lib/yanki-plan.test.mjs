// Kural tabanlı plan yedeğinin testleri (Ollama yokken). Paket kurmadan: npm test
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { resolve as resolvePath } from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";

// @shared takma adını ve uzantısız importları Node için çevir
const sharedDir = resolvePath(import.meta.dirname, "../../shared");
registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith("@shared/")) {
      const target = resolvePath(sharedDir, specifier.slice("@shared/".length));
      return next(pathToFileURL(/\.\w+$/.test(target) ? target : `${target}.ts`).href, context);
    }
    const bare = specifier.startsWith(".") && !/\.\w+$/.test(specifier);
    return next(bare ? `${specifier}.ts` : specifier, context);
  },
});

const { keywordPlan, checkPlan } = await import("./yanki-plan.ts");
const plan = (text) => {
  const { params } = keywordPlan(text);
  assert.equal(checkPlan(params), null, `geçersiz plan: ${text}`);
  return params;
};
const counts = (p) => [p.mat, p.turkce, p.fen];

test("ağırlıklı ders toplamdan en büyük payı alır", () => {
  const p = plan("Türkçe ağırlıklı 10 soru");
  assert.equal(p.mat + p.turkce + p.fen, 10);
  assert.ok(p.turkce > p.mat && p.turkce > p.fen, counts(p).join(","));
  const f = plan("bugün fen ağırlıklı olsun, 12 soru");
  assert.ok(f.fen > f.mat && f.fen > f.turkce, counts(f).join(","));
});

test("farklı vurgu kalıpları", () => {
  for (const text of ["Türkçeye ağırlık ver, 10 soru", "daha çok Türkçe olsun, 10 soru", "10 soru, Türkçe daha fazla olsun"]) {
    const p = plan(text);
    assert.ok(p.turkce > p.mat && p.turkce > p.fen, `${text} -> ${counts(p)}`);
  }
});

test("toplam yokken ağırlıklı ders öne çıkar", () => {
  const p = plan("bugün Türkçe ağırlıklı olsun");
  assert.ok(p.turkce > p.mat && p.turkce > p.fen, counts(p).join(","));
});

test("azaltılan ders az soru alır", () => {
  const p = plan("Çocuklar çıkarmada zorlanıyor, bugün kolay olsun, Türkçe de az olsun.");
  assert.equal(p.zorluk, 1);
  assert.equal(p.odak, 2);
  assert.ok(p.turkce < p.mat && p.turkce < p.fen, counts(p).join(","));
  assert.ok(p.turkce > 0);
});

test("eski davranış korunur", () => {
  assert.deepEqual(counts(plan("6 matematik ve 3 fen")), [6, 0, 3]);
  assert.deepEqual(counts(plan("sadece matematik, 10 soru")), [10, 0, 0]);
  const p = plan("Yarın 4. sınıf, çarpmada zorlanıyorlar, 20 soru");
  assert.equal(p.mat + p.turkce + p.fen, 20);
  assert.ok(p.mat > p.turkce);
  assert.equal(p.odak, 3);
  // "çarpma ağırlıklı" bir ders vurgusu değil, odak
  const q = plan("çarpma ağırlıklı 10 soru");
  assert.equal(q.odak, 3);
  assert.ok(q.mat > q.turkce);
});
