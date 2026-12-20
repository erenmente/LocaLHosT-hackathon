// Entegrasyon: telefonlar arası aktarım (G, T, D) + uyarlanabilir zorluk + cihaz kaydı + internetsiz çalışma
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { decodePacket, encodePacket, encodePacketLong } from "@shared/yanki/protocol";
import { decodeSamples, encodeToSamples } from "@shared/yanki/wave";
import { TOPICS, createTopicPacket, readTopic } from "@shared/yanki/topics";
import { buildDailyPlan, emptyLevels } from "@shared/yanki/seed";
import { relayPacket, relayTopicPacket } from "../src/state/relay.ts";
import { answer, currentQuestion, startSession } from "../src/state/session.ts";
import { loadState, saveState } from "../src/state/storage.ts";
import { DEMO_PROFILES } from "../src/state/profiles.ts";

const CHANNEL = 7;
const daily = { channel: CHANNEL, seq: 1, template: "G", params: [1, 4, 12, 2, 10, 5, 5, 3, 22347] };
const lesson = { channel: CHANNEL, seq: 2, template: "T", params: [1, 4, 12, 5, 42] };

/** Ses: metni ggwave örneklerine çevirip geri çözer (hoparlör → mikrofon yerine) */
async function overSound(raw) {
  const found = await decodeSamples(await encodeToSamples(raw));
  assert.deepEqual(found, [raw]);
  return found[0];
}

function fakeStorage() {
  const map = new Map();
  const ls = { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, String(v)), removeItem: (k) => void map.delete(k) };
  Object.defineProperty(globalThis, "localStorage", { value: ls, configurable: true, writable: true });
}

/** Yarım bir günlük planı olan, seviye kaydı dolu bir telefon */
function phoneWithSession(profile) {
  const raw = encodePacket(daily);
  let session = startSession(daily, raw, profile.progress, null, profile.levels);
  let progress = profile.progress;
  let levels = profile.levels;
  for (let i = 0; i < 3; i++) {
    const r = answer(session, currentQuestion(session).answer, progress, levels, 100 + i);
    session = r.session;
    progress = r.progress;
    levels = r.levels;
  }
  return { channel: CHANNEL, lastPacketRaw: raw, lastPacketDate: "2026-12-20", progress, levels, session, profileId: profile.id, seenPackets: [raw] };
}

test("G paketi telefondan telefona aktarılır; alıcı aynı yayını kendi seviyesiyle açar", async () => {
  const [a, , c] = DEMO_PROFILES;
  const sender = phoneWithSession(c);
  const before = structuredClone(sender);
  const first = await overSound(encodePacket(daily)); // öğretmen → telefon 1
  assert.equal(first, sender.session.packetRaw);
  const outgoing = relayPacket(sender);
  assert.equal(outgoing, first, "yalnız özgün paket aktarılır");
  assert.deepEqual(sender, before, "aktarım gönderenin kaydını değiştirmez");
  const heard = await overSound(outgoing); // telefon 1 → telefon 2
  const { packet } = decodePacket(heard);
  // Seviye ve ilerleme pakete girmez: alıcı kendi geçmişine göre açar
  assert.ok(!heard.includes("M.4.") && heard.length === 12);
  const receiverPlan = startSession(packet, heard, a.progress, null, a.levels).questions;
  const senderPlan = startSession(packet, heard, c.progress, null, c.levels).questions;
  assert.notDeepEqual(receiverPlan, senderPlan);
  // Geçmişi olmayan iki telefon aynı yayından aynı planı kurar (sonuç gönderenin kaydına bağlı değil)
  const fresh = () => startSession(packet, heard, {}, null, emptyLevels()).questions;
  assert.deepEqual(fresh(), fresh());
  assert.equal(fresh().length, buildDailyPlan(daily).length);
});

test("T paketi telefondan telefona aktarılır, Y1 ve Y2 biçimiyle", async () => {
  for (const encode of [encodePacket, encodePacketLong]) {
    const raw = await overSound(encode(lesson));
    const session = startSession(lesson, raw, {}, null, emptyLevels());
    const state = { channel: CHANNEL, lastPacketRaw: null, lastPacketDate: null, progress: {}, levels: emptyLevels(), session, profileId: null, seenPackets: [raw] };
    const out = relayPacket(state);
    assert.equal(out, raw);
    const heard = await overSound(out);
    assert.deepEqual(decodePacket(heard), { ok: true, packet: lesson });
  }
});

test("48 konu anlatımının (D) her biri iki ses aktarımından sonra aynı konuyu açar, öğrenci kaydı değişmez", async () => {
  assert.equal(TOPICS.length, 48);
  const phone = phoneWithSession(DEMO_PROFILES[2]);
  const before = structuredClone(phone);
  for (const topic of TOPICS) {
    const raw = encodePacket(createTopicPacket(CHANNEL, 9, topic.no));
    const first = await overSound(raw); // öğretmen → telefon 1
    assert.deepEqual(readTopic(first, CHANNEL), topic);
    const outgoing = relayTopicPacket(first, phone.channel);
    assert.equal(outgoing, raw, `konu ${topic.no}: özgün paket aktarılmalı`);
    const heard = await overSound(outgoing); // telefon 1 → telefon 2
    assert.deepEqual(readTopic(heard, CHANNEL), topic, `konu ${topic.no}`);
    assert.equal(readTopic(heard, CHANNEL + 1), null, "başka kanal açmaz");
  }
  assert.deepEqual(phone, before, "D aktarımı oturum, ilerleme ve seviyeye dokunmaz");
  // Okunabilir Y1 biçimindeki konu paketi de aktarılır
  const long = encodePacketLong(createTopicPacket(CHANNEL, 9, TOPICS[0].no));
  assert.equal(relayTopicPacket(await overSound(long), CHANNEL), long);
});

test("D aktarımı yalnızca geçerli, bu kanaldaki konu paketini yayınlar", () => {
  const raw = encodePacket(createTopicPacket(CHANNEL, 9, TOPICS[5].no));
  assert.equal(relayTopicPacket(raw, 8), null);
  assert.equal(relayTopicPacket(raw, null), null);
  assert.equal(relayTopicPacket(null, CHANNEL), null);
  assert.equal(relayTopicPacket(` ${raw}`, CHANNEL), null);
  assert.equal(relayTopicPacket(raw.slice(1), CHANNEL), null);
  assert.equal(relayTopicPacket(encodePacket(daily), CHANNEL), null, "G paketi konu olarak aktarılmaz");
  assert.equal(relayTopicPacket(encodePacketLong(createTopicPacket(CHANNEL, 9, 1)) + " ek", CHANNEL), null);
  assert.equal(relayTopicPacket(encodePacket({ channel: CHANNEL, seq: 9, template: "D", params: [1, 3, 1] }), CHANNEL), null);
});

test("uygulama yeniden açılınca ilerleme ve seviyeler korunur; D paketi sonrası da aynı", () => {
  fakeStorage();
  const phone = phoneWithSession(DEMO_PROFILES[0]);
  const topicRaw = encodePacket(createTopicPacket(CHANNEL, 9, TOPICS[10].no));
  // Uygulamanın D işleyişi: yalnızca seenPackets büyür
  saveState({ ...phone, seenPackets: [...phone.seenPackets, topicRaw] });
  const reopened = loadState();
  assert.deepEqual(reopened.progress, phone.progress);
  assert.deepEqual(reopened.levels, phone.levels);
  assert.deepEqual(reopened.session, phone.session);
  assert.equal(relayPacket(reopened), phone.session.packetRaw, "yarım planın paketi hâlâ aktarılabilir");
});

test("internet olmadan çalışır: ağ çağrısı kodu yok, ağ kapalıyken tam akış çalışır", async () => {
  const roots = [resolve(import.meta.dirname, "../src"), resolve(import.meta.dirname, "../../shared/yanki")];
  const files = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (/\.(ts|tsx)$/.test(name) && !path.includes("/dev/")) files.push(path);
    }
  };
  roots.forEach(walk);
  for (const file of files) {
    const code = readFileSync(file, "utf8");
    assert.ok(!/\bfetch\s*\(|XMLHttpRequest|WebSocket|EventSource|supabase|["'`]\/api\//i.test(code), `${file} ağa bağlanıyor`);
  }
  const capacitor = readFileSync(resolve(import.meta.dirname, "../capacitor.config.ts"), "utf8");
  assert.ok(!/server\s*:/.test(capacitor), "Capacitor uzak sunucu kullanmamalı");

  const original = globalThis.fetch;
  globalThis.fetch = () => { throw new Error("ağ kapalı"); };
  try {
    const raw = await overSound(encodePacket(daily));
    let s = startSession(decodePacket(raw).packet, raw, {}, null, emptyLevels());
    let progress = {};
    let levels = emptyLevels();
    while (s.phase !== "bitti") {
      const r = answer(s, currentQuestion(s).answer, progress, levels);
      s = r.session;
      progress = r.progress;
      levels = r.levels;
    }
    assert.equal(s.results.length, s.questions.length);
    assert.ok(Object.keys(levels.skills).length > 0);
    const topicRaw = await overSound(encodePacket(createTopicPacket(CHANNEL, 9, TOPICS[47].no)));
    assert.deepEqual(readTopic(topicRaw, CHANNEL), TOPICS[47]);
  } finally {
    globalThis.fetch = original;
  }
});
