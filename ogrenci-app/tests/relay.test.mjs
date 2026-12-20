import { test } from "node:test";
import assert from "node:assert/strict";
import { decodePacket, encodePacket, encodePacketLong } from "@shared/yanki/protocol";
import { decodeSamples, encodeToSamples } from "@shared/yanki/wave";
import { nextOfflinePacket } from "../src/state/calendar.ts";
import { relayPacket } from "../src/state/relay.ts";
import { startSession } from "../src/state/session.ts";

const daily = { channel: 7, seq: 1, template: "G", params: [1, 4, 12, 2, 10, 5, 5, 3, 22347] };
const lesson = { channel: 7, seq: 2, template: "T", params: [1, 4, 12, 5, 42] };
const original = encodePacket(daily);

function received(raw) {
  const progress = { "M.4.1.2.1": { correct: 0, total: 4 } };
  const { packet } = decodePacket(raw);
  return {
    channel: 7,
    lastPacketRaw: packet.template === "G" ? raw : original,
    lastPacketDate: "2026-12-19",
    seenPackets: [original, raw],
    profileId: "yerel-profil",
    progress,
    session: startSession(packet, raw, progress),
  };
}

test("aktif dersin özgün metni aktarılır, önceki günlük plan ve öğrenci bilgileri gönderilmez", () => {
  for (const encode of [encodePacket, encodePacketLong]) {
    for (const packet of [daily, lesson]) {
      const raw = encode(packet);
      const state = received(raw);
      state.session.results.push({ given: "yerel-cevap", correct: false });
      const before = structuredClone(state);
      assert.equal(relayPacket(state), raw);
      assert.deepEqual(state, before);
    }
  }
});

test("oturum, kabul kaydı veya eşleşen kanal yoksa yayın yapılmaz", () => {
  const state = received(encodePacket(lesson));
  for (const patch of [{ session: null }, { seenPackets: [original] }, { channel: null }, { channel: 8 }]) {
    assert.equal(relayPacket({ ...state, ...patch }), null);
  }
});

test("telefonun takvimden oluşturduğu plan önceki yayının yerine aktarılmaz", () => {
  const state = received(original);
  const next = nextOfflinePacket(original, state.lastPacketDate, "2026-12-20");
  assert.ok(next);
  state.lastPacketRaw = next.raw;
  state.session = startSession(next.packet, next.raw, state.progress);
  assert.equal(relayPacket(state), null);
});

test("kayıtta görünse bile bozuk, ek metinli veya desteklenmeyen paket aktarılmaz", () => {
  const state = received(original);
  for (const raw of [
    original.slice(1),
    encodePacketLong(daily) + " yerel-cevap",
    encodePacket({ ...daily, params: [2, ...daily.params.slice(1)] }),
    encodePacket({ ...lesson, params: [1, 4, 255, 5, 42] }),
    encodePacket({ ...lesson, params: [1, 3, 12, 5, 42] }),
  ]) {
    state.session.packetRaw = raw;
    state.seenPackets.push(raw);
    assert.equal(relayPacket(state), null);
  }
});

test("ggwave ile iki ses aktarımından sonra alıcı aynı Y1 ve Y2 yayınını çözer", async () => {
  for (const packet of [daily, lesson]) {
    for (const encode of [encodePacketLong, encodePacket]) {
      const raw = encode(packet);
      const [first] = await decodeSamples(await encodeToSamples(raw));
      assert.equal(first, raw);
      const outgoing = relayPacket(received(first));
      assert.equal(outgoing, raw);
      const found = await decodeSamples(await encodeToSamples(outgoing));
      assert.deepEqual(found, [raw]);
      assert.deepEqual(decodePacket(found[0]), { ok: true, packet });
    }
  }
});
