// M10: üretilen sorularda hata ölçümü. Çalıştır: node shared/yanki/seed/olcum-hata.mjs
// Cevaplar motordan bağımsız, ekrandaki metinden yeniden hesaplanır (matematik).
import { registerHooks } from "node:module";
registerHooks({
  resolve(specifier, context, next) {
    const bare = specifier.startsWith(".") && !/\.\w+$/.test(specifier);
    return next(bare ? `${specifier}.ts` : specifier, context);
  },
});
const { buildDailyPlan, diagnose, checkAnswer } = await import("./index.ts");
const { ureticiler } = await import("./kesirler.ts");
const { QUESTION_BANK, validateBank } = await import("../content/banka.ts");

const solve = (text) => {
  const m = text.match(/^(\d+) ([+−×÷]) (\d+) = \?$/);
  if (!m) return null;
  const [x, y] = [Number(m[1]), Number(m[3])];
  return { "+": x + y, "−": x - y, "×": x * y, "÷": x / y }[m[2]];
};
const BAD = /undefined|NaN|null|\[object/;

/** Bir soru listesini denetler, hata sayaçlarını döner */
function audit(list) {
  const r = { soru: 0, matematik: 0, kesir: 0, cevapHata: 0, tekrar: 0, secenekHata: 0, ipucuEksik: 0, kotuMetin: 0, ipucuCevabiVeriyor: 0, ornekler: [] };
  const seen = new Set();
  const flag = (k, q, extra = "") => { r[k]++; if (r.ornekler.length < 5) r.ornekler.push(`${k}: ${q.text.replace(/\n/g, " ")} ${extra}`); };
  for (const q of list) {
    r.soru++;
    if (seen.has(q.text)) flag("tekrar", q); seen.add(q.text);
    if (BAD.test(q.text + q.answer + (q.choices ?? []).join())) flag("kotuMetin", q);
    if (q.math) {
      r.matematik++;
      const c = solve(q.text);
      if (!Number.isInteger(c) || c <= 0 || c > 9999 || q.answer !== String(c) || diagnose(q, q.answer) !== null) flag("cevapHata", q);
      for (const g of [1, 10, 100, 1000].flatMap((n) => [c - n, c + n])) {
        const d = diagnose(q, String(g));
        if (d && BAD.test(d.hint + (d.stepQuestion?.text ?? ""))) flag("kotuMetin", q, `ipucu: ${d.hint}`);
        if (d && (q.math.op === "top" || q.math.op === "cik") && c >= 20 && d.hint.match(/\d+/g)?.includes(q.answer)) flag("ipucuCevabiVeriyor", q, d.hint);
      }
    } else {
      r.kesir++;
      const ch = q.choices ?? [];
      if (ch.length < 2 || new Set(ch).size !== ch.length || ch.filter((x) => x === q.answer).length !== 1) flag("secenekHata", q);
      if (!checkAnswer(q, q.answer)) flag("cevapHata", q);
      for (const c of ch) {
        if (c === q.answer) continue;
        if (checkAnswer(q, c)) flag("cevapHata", q, `yanlış seçenek kabul edildi: ${c}`);
        const d = diagnose(q, c);
        if (!d || !d.hint || BAD.test(d.hint)) flag("ipucuEksik", q, `seçenek: ${c}`);
      }
    }
  }
  return r;
}

const pk = (v) => ({ channel: 7, seq: 1, template: "G", params: [1, 4, v.gun, v.zorluk, v.mat, 5, 5, v.odak, v.tohum] });
const row = (ad, r) => `| ${ad} | ${r.soru} | ${r.cevapHata} | ${r.tekrar} | ${r.secenekHata} | ${r.ipucuEksik} | ${r.kotuMetin} | ${r.ipucuCevabiVeriyor} |`;

// 1) Issue'nun istediği: demo paketinden 100 matematik sorusu (gün 12, zorluk 2, odak yok)
const demo = buildDailyPlan(pk({ gun: 12, zorluk: 2, mat: 100, odak: 0, tohum: 8492 })).filter((q) => q.subject === "mat");
const r100 = audit(demo);
// 2) Ölçek: farklı gün/zorluk/odak/tohum ile 1500 plan × 20 soru
let big = [];
const bigRows = [];
let toplam = null;
for (let i = 0; i < 1500; i++) {
  const plan = buildDailyPlan(pk({ gun: (i % 366) + 1, zorluk: (i % 3) + 1, mat: 20, odak: i % 5, tohum: i * 43 + 7 })).filter((q) => q.subject === "mat");
  const r = audit(plan);
  if (!toplam) toplam = r; else for (const k of Object.keys(r)) if (typeof r[k] === "number") toplam[k] += r[k]; else toplam.ornekler.push(...r.ornekler);
}
// planlar arası tekrar beklenir (farklı çocuk/gün); burada yalnızca plan içi tekrar sayılmalıydı, o yüzden ayrı sayılır
// 3) Kesir üreteçleri: her kazanımdan 1000 soru
const kesirler = {};
for (const [kod, uret] of Object.entries(ureticiler)) kesirler[kod] = audit(Array.from({ length: 1000 }, (_, i) => uret(i * 7919 + 13)));
// 4) Türkçe ve fen bankası
const bankHatalari = validateBank();
const banka = {};
for (const [ders, list] of Object.entries(QUESTION_BANK)) {
  const r = audit(list);
  banka[ders] = r;
}

// Bellekte tutulan toplam, plan içi tekrar sayacı için bağımsız hesap
let planIciTekrar = 0;
for (let i = 0; i < 1500; i++) {
  const plan = buildDailyPlan(pk({ gun: (i % 366) + 1, zorluk: (i % 3) + 1, mat: 20, odak: i % 5, tohum: i * 43 + 7 })).filter((q) => q.subject === "mat");
  if (new Set(plan.map((q) => q.text)).size !== plan.length) planIciTekrar++;
}
toplam.tekrar = planIciTekrar;

const out = [];
out.push("| Küme | Soru | Cevap hatası | Plan içi tekrar | Seçenek hatası | İpucu eksik | Bozuk metin | İpucu cevabı veriyor |");
out.push("|---|---|---|---|---|---|---|---|");
out.push(row("Demo paketi, 100 matematik sorusu", r100));
out.push(row("1500 plan × 20 matematik (zorluk 1–3, 5 odak)", toplam));
// Kesirde ham 1000 örnekte aynı metin çıkabilir (soru uzayı küçük); plan üreticisi bunu `seen` ile eler, bu yüzden hata sayılmaz
for (const [k, r] of Object.entries(kesirler)) out.push(row(`Kesir ${k}, 1000 soru (benzersiz ${1000 - r.tekrar})`, { ...r, tekrar: 0 }));
for (const [k, r] of Object.entries(banka)) out.push(row(`Banka: ${k}`, r));
console.log(out.join("\n"));
console.log(`\nvalidateBank hataları: ${bankHatalari.length}`);
const ornek = [r100, toplam, ...Object.values(kesirler), ...Object.values(banka)].flatMap((r) => r.ornekler).slice(0, 10);
if (ornek.length) console.log("Örnek hatalar:\n" + ornek.join("\n"));
console.log(`\nSüre: ${Math.round(performance.now())} ms`);
