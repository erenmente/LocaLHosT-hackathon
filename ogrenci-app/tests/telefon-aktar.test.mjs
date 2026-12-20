// Telefonlar arası aktarım: G, T, D ve W paketleri, öğretmen yayınından sonra iki ardışık telefon → telefon ses aktarımı.
// Telefonlar arası çalma, uygulamadaki tek paylaşım kartının (components/ShareCard) kullandığı audio/share motoruyla yapılır.
import assert from "node:assert/strict";
import test from "node:test";
import { decodePacket, encodePacket } from "@shared/yanki/protocol";
import { decodeSamples, encodeToSamples } from "@shared/yanki/wave";
import { decodeWeekly } from "@shared/yanki/weekly";
import { createTopicPacket, readTopic } from "@shared/yanki/topics";
import { emptyLevels } from "@shared/yanki/seed";
import { buildPacket, defaultDraft } from "../../src/lib/weekly-draft.ts";
import { buildShareSignal, SHARE_REPEAT } from "../src/audio/share.ts";
import { relayPacket, relayTopicPacket } from "../src/state/relay.ts";
import { answer, currentQuestion, startSession } from "../src/state/session.ts";
import { DEMO_PROFILES } from "../src/state/profiles.ts";
import {
  answerDay,
  dayKey,
  emptyWeekly,
  openDay,
  profileWeekly,
  receiveProgram,
  shareText,
} from "../src/state/weekly.ts";

const CH = 7;
const RATE = 48000;

/** Öğretmen yayını (panelin kullandığı ortak kodlayıcı) → telefon mikrofonu */
async function teacherToPhone(raw) {
  const heard = await decodeSamples(await encodeToSamples(raw, RATE), RATE);
  assert.deepEqual(heard, [raw]);
  return heard[0];
}

/** Telefon → telefon: paylaşım kartının ürettiği 3 tekrarlı sinyal, alıcı ilkini kullanır */
async function phoneToPhone(raw) {
  const heard = await decodeSamples(await buildShareSignal(raw, RATE, SHARE_REPEAT), RATE);
  assert.deepEqual(heard, Array(SHARE_REPEAT).fill(raw));
  return heard[0];
}

/** Paket alıp birkaç soru cevaplamış telefon (G/T): cevaplar, seviye ve ilerleme kayıtta */
function phoneWith(raw, profile) {
  const { packet } = decodePacket(raw);
  let session = startSession(packet, raw, profile.progress, packet.template === "T" ? { title: "Ders", notes: [] } : null, profile.levels);
  let progress = profile.progress;
  let levels = profile.levels;
  for (let i = 0; i < 2; i++) {
    const r = answer(session, currentQuestion(session).answer, progress, levels, 50 + i);
    session = r.session;
    progress = r.progress;
    levels = r.levels;
  }
  return { channel: CH, lastPacketRaw: raw, lastPacketDate: "2026-12-20", progress, levels, session, pausedSession: null, profileId: profile.id, seenPackets: [raw] };
}

for (const [name, packet] of [
  ["G (günlük plan)", { channel: CH, seq: 11, template: "G", params: [1, 4, 12, 2, 10, 5, 5, 3, 22347] }],
  ["T (kesir dersi)", { channel: CH, seq: 12, template: "T", params: [1, 4, 12, 5, 42] }],
]) {
  test(`${name}: öğretmen → telefon 1 → telefon 2 → telefon 3, yalnızca orijinal paket gider`, async () => {
    const original = encodePacket(packet);
    let raw = await teacherToPhone(original);
    for (const [from, to] of [[DEMO_PROFILES[2], DEMO_PROFILES[0]], [DEMO_PROFILES[0], DEMO_PROFILES[1]]]) {
      const sender = phoneWith(raw, from);
      const before = structuredClone(sender);
      const outgoing = relayPacket(sender);
      assert.equal(outgoing, original, "aktarılan metin öğretmenin paketidir");
      assert.equal(outgoing.length, 12, "pakete cevap, profil ya da seviye eklenmez");
      assert.deepEqual(sender, before, "aktarım gönderenin kaydını değiştirmez");
      raw = await phoneToPhone(outgoing);
      assert.deepEqual(decodePacket(raw), { ok: true, packet });
      // Alıcı kendi kaydıyla açar
      const s = startSession(packet, raw, to.progress, null, to.levels);
      assert.ok(s.questions.length > 0);
      assert.deepEqual(s.results, []);
    }
  });
}

test("D (konu anlatımı): iki ardışık aktarımdan sonra aynı konu açılır", async () => {
  const original = encodePacket(createTopicPacket(CH, 21, 12));
  let raw = await teacherToPhone(original);
  const topic = readTopic(raw, CH);
  assert.ok(topic);
  for (let hop = 0; hop < 2; hop++) {
    const outgoing = relayTopicPacket(raw, CH);
    assert.equal(outgoing, original);
    raw = await phoneToPhone(outgoing);
    assert.deepEqual(readTopic(raw, CH), topic);
  }
  // Kanal tutmuyorsa ya da metin bozuksa yayın yapılmaz
  assert.equal(relayTopicPacket(raw, CH + 1), null);
  assert.equal(relayTopicPacket(raw + " ek", CH), null);
});

test("W: öğretmen panelinde kurulan program öğrencide açılır, ikinci ve üçüncü öğrenciye cevapsız aktarılır", async () => {
  // Öğretmen paneli taslağı ve paketi (src/lib/weekly-draft.ts)
  const draft = { ...defaultDraft("2026-12-20", CH, 2026), length: 7 };
  const { packet, text } = buildPacket(draft, 321);
  let raw = await teacherToPhone(text);

  // Öğrenci 1: programı alır, ilk günü çözer
  let s1 = receiveProgram(emptyWeekly(), "A", raw, CH, 1000).saved;
  const id = `${CH}:321`;
  s1 = openDay(s1, "A", id, 0, emptyLevels()).saved;
  const q = profileWeekly(s1, "A").sessions[dayKey(id, 0)].questions[0];
  s1 = answerDay(s1, "A", id, 0, q.answer, {}, emptyLevels()).saved;
  assert.ok(Object.keys(profileWeekly(s1, "A").store.programs[id].answers).length > 0);

  let sender = s1;
  for (let hop = 0; hop < 2; hop++) {
    const before = structuredClone(sender);
    const outgoing = shareText(sender, id);
    assert.equal(outgoing, text, "yalnızca orijinal W paketi");
    assert.deepEqual(sender, before);
    raw = await phoneToPhone(outgoing);
    const decoded = decodeWeekly(raw);
    assert.ok(decoded.ok);
    assert.deepEqual(decoded.packet, packet);
    const friend = receiveProgram(emptyWeekly(), "A", raw, CH, 5000 + hop);
    assert.equal(friend.status, "yeni");
    assert.deepEqual(friend.program.answers, {}, "cevaplar aktarılmaz");
    sender = friend.saved;
  }
});
