// Öğretmen panelindeki haftalık program taslağı ve yayın numarası kurallarının testleri: npm test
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

const d = await import("./weekly-draft.ts");
const { decodeWeekly, WEEKLY_CHARS } = await import("../../shared/yanki/weekly.ts");
const { WEEKLY_TOPIC_SUPPORT } = await import("../../shared/yanki/seed/weekly-support.ts");
const { TOPICS } = await import("../../shared/yanki/topics/index.ts");

test("Türkçe gün adları başlangıç tarihine göre hesaplanır", () => {
  assert.equal(d.turkishDayName("2026-12-21"), "Pazartesi");
  assert.equal(d.turkishDayName("2026-12-22"), "Salı");
  assert.equal(d.turkishDayName("2026-12-20"), "Pazar");
  assert.equal(d.addDays("2026-12-30", 3), "2027-01-02");
  assert.equal(d.turkishDayName(d.addDays("2026-12-21", 6)), "Pazar");
  assert.equal(d.formatTurkishDate("2026-12-21"), "21 Aralık 2026 Pazartesi");
});

test("soru seçenekleri core desteğinden gelir: 48 konu, 18 yalnızca anlatım", () => {
  assert.equal(TOPICS.length, 48);
  const reading = TOPICS.filter((t) => d.isReadingOnly(t.no));
  assert.equal(reading.length, 18);
  for (const t of TOPICS) {
    const s = WEEKLY_TOPIC_SUPPORT.get(t.no);
    assert.deepEqual(d.questionOptions(t.no), s.allowedCounts.filter((n) => n > 0));
    if (t.subject !== "mat" && !d.isReadingOnly(t.no)) assert.deepEqual(d.questionOptions(t.no), [5]);
    if (t.subject === "mat" && !d.isReadingOnly(t.no)) assert.deepEqual(d.questionOptions(t.no), [5, 10, 15]);
  }
  const r = reading[0].no;
  assert.equal(d.fitQuestions(r, 10), 0);
});

test("varsayılan taslak geçerli ve 1/3/5/7 günde doğru uzunlukta paket verir", () => {
  const draft = d.defaultDraft("2026-12-21", 7, 1234);
  assert.equal(d.draftError(draft), null);
  for (const length of [1, 3, 5, 7]) {
    const { text, packet } = d.buildPacket({ ...draft, length }, 42);
    assert.equal(text.length, WEEKLY_CHARS[length]);
    const back = decodeWeekly(text);
    assert.ok(back.ok);
    assert.deepEqual(back.packet, packet);
    assert.equal(back.packet.broadcastId, 42);
  }
});

test("yanlış soru sayısı core doğrulamasına takılır", () => {
  const draft = d.defaultDraft("2026-12-21", 7, 1);
  const reading = TOPICS.find((t) => d.isReadingOnly(t.no)).no;
  const bad = { ...draft, days: draft.days.map((x, i) => (i === 0 ? { topic: reading, questions: 5 } : x)) };
  assert.match(d.draftError(bad), /yalnızca konu anlatımı/);
});

test("bozuk kayıt güvenle taslağa çevrilir", () => {
  const fb = d.defaultDraft("2026-12-21", 7, 5);
  assert.deepEqual(d.normalizeDraft(null, fb), fb);
  const n = d.normalizeDraft({ channel: 999, length: 4, startDate: "2026-02-30", days: [{ topic: 999, questions: 3 }] }, fb);
  assert.equal(n.channel, 7);
  assert.equal(n.length, 5);
  assert.equal(n.startDate, "2026-12-21");
  assert.equal(n.days.length, 7);
  assert.equal(d.draftError(n), null);
});

test("aynı programın tekrarı aynı numarayı, yeni program yeni numarayı alır", () => {
  const draft = d.defaultDraft("2026-12-21", 7, 9);
  const key = d.programKey(draft);
  let state = d.EMPTY_BROADCAST;
  const first = d.broadcastIdFor(state, key, 100);
  assert.deepEqual(first, { id: 100, repeat: false });
  const text = d.buildPacket(draft, first.id).text;
  state = d.commitBroadcast(state, key, first.id, text);
  // tekrar yayın (ve tekrar sayısı değişse bile) aynı numara ve aynı paket
  assert.deepEqual(d.broadcastIdFor(state, d.programKey({ ...draft, repeat: 5 }), 100), { id: 100, repeat: true });
  assert.equal(d.buildPacket(draft, 100).text, text);
  // sayfa yenilenince (JSON) durum korunur
  state = d.normalizeBroadcast(JSON.parse(JSON.stringify(state)));
  const changed = { ...draft, length: 3 };
  const next = d.broadcastIdFor(state, d.programKey(changed), 100);
  assert.deepEqual(next, { id: 101, repeat: false });
  // sınırda başa döner (0–65535)
  assert.equal(d.broadcastIdFor({ lastId: 65535, sent: null }, "x", 0).id, 0);
});

test("WAV süresi boyuttan hesaplanır", () => {
  assert.equal(d.wavSeconds(44 + 48000 * 2 * 3), 3);
});
