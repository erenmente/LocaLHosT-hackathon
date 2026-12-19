// Çevrimdışı takvim (A7)
import assert from "node:assert/strict";
import test from "node:test";
import { decodePacket, encodePacket } from "@shared/yanki/protocol";
import { daysBetween, nextOfflinePacket, todayKey } from "../src/state/calendar.ts";

const DEMO_RAW = "daBfunQwbO6L"; // kanal 7, paket 1, G 1,4,12,2,10,5,5,3,22347 (kısa Y2 biçimi)

test("todayKey yerel tarihi YYYY-MM-DD verir", () => {
  assert.equal(todayKey(new Date(2026, 11, 20, 23, 59)), "2026-12-20");
  assert.equal(todayKey(new Date(2026, 0, 5, 0, 1)), "2026-01-05");
  assert.match(todayKey(), /^\d{4}-\d{2}-\d{2}$/);
});

test("daysBetween ay, yıl ve artık yıl geçişlerinde doğru", () => {
  assert.equal(daysBetween("2026-12-20", "2026-12-21"), 1);
  assert.equal(daysBetween("2026-12-31", "2027-01-01"), 1);
  assert.equal(daysBetween("2028-02-28", "2028-03-01"), 2);
  assert.equal(daysBetween("2026-12-21", "2026-12-20"), -1);
  assert.equal(daysBetween("2026-03-28", "2026-03-30"), 2); // yaz saati geçişi
  assert.ok(Number.isNaN(daysBetween("bozuk", "2026-12-20")));
});

test("1 gün sonra: gun +1, tohum türetilir, diğerleri aynı", () => {
  const next = nextOfflinePacket(DEMO_RAW, "2026-12-20", "2026-12-21");
  assert.ok(next);
  const p = next.packet.params;
  assert.equal(p[2], 13);
  assert.equal(p[8], (22347 * 31 + 7919) % 65536);
  assert.deepEqual([p[0], p[1], p[3], p[4], p[5], p[6], p[7]], [1, 4, 2, 10, 5, 5, 3]);
  assert.equal(next.packet.channel, 7);
  assert.equal(next.packet.seq, 1);
  // raw geçerli bir paket ve packet ile aynı
  const back = decodePacket(next.raw);
  assert.ok(back.ok);
  assert.deepEqual(back.packet, next.packet);
  // deterministik
  assert.deepEqual(nextOfflinePacket(DEMO_RAW, "2026-12-20", "2026-12-21"), next);
});

test("3 gün sonra: gun +3 ve farklı tohum", () => {
  const one = nextOfflinePacket(DEMO_RAW, "2026-12-20", "2026-12-21");
  const three = nextOfflinePacket(DEMO_RAW, "2026-12-20", "2026-12-23");
  assert.equal(three.packet.params[2], 15);
  assert.equal(three.packet.params[8], (22347 * 31 + 3 * 7919) % 65536);
  assert.notEqual(three.raw, one.raw);
});

test("gun 366'yı aşmaz", () => {
  const raw = encodePacket({ channel: 7, seq: 2, template: "G", params: [1, 4, 365, 2, 10, 5, 5, 3, 100] });
  const next = nextOfflinePacket(raw, "2026-12-20", "2026-12-30");
  assert.equal(next.packet.params[2], 366);
});

test("aynı gün, geçmiş tarih, G olmayan ya da bozuk paket → null", () => {
  assert.equal(nextOfflinePacket(DEMO_RAW, "2026-12-20", "2026-12-20"), null);
  assert.equal(nextOfflinePacket(DEMO_RAW, "2026-12-20", "2026-12-19"), null);
  const telafi = encodePacket({ channel: 7, seq: 3, template: "T", params: [1, 4, 3, 5, 10] });
  assert.equal(nextOfflinePacket(telafi, "2026-12-20", "2026-12-21"), null);
  assert.equal(nextOfflinePacket("Y1|7|1|G|bozuk|00", "2026-12-20", "2026-12-21"), null);
  assert.equal(nextOfflinePacket(DEMO_RAW, "bozuk", "2026-12-21"), null);
});
