// Ses paketi sözleşmesi (O2, #33): kısa Y2 biçimi ve eski Y1 uyumu
import assert from "node:assert/strict";
import test from "node:test";
import { decodePacket, encodePacket, encodePacketLong, SHORT_PACKET_LENGTH } from "@shared/yanki/protocol";

const demo = { channel: 7, seq: 1, template: "G", params: [1, 4, 12, 2, 10, 5, 5, 3, 8492] };

test("demo paketi 12 karakter ve sabit (değişirse eski kayıtlar açılmaz)", () => {
  assert.equal(encodePacket(demo), "4$({nM5TQq]y");
  assert.equal(encodePacketLong(demo), "Y1|7|1|G|1,4,12,2,10,5,5,3,8492|47");
});

test("uç değerler ve T türü 12 karaktere sığar, geri aynen açılır", () => {
  const cases = [
    demo,
    { channel: 0, seq: 0, template: "G", params: [1, 1, 1, 1, 0, 0, 1, 0, 0] },
    { channel: 255, seq: 255, template: "G", params: [9, 8, 366, 3, 20, 20, 20, 4, 65535] },
    { channel: 7, seq: 3, template: "T", params: [1, 4, 3, 5, 10] },
    { channel: 255, seq: 255, template: "T", params: [9, 8, 255, 20, 65535] },
  ];
  for (const p of cases) {
    const raw = encodePacket(p);
    assert.equal(raw.length, SHORT_PACKET_LENGTH);
    assert.ok(!raw.includes("|") && !raw.includes(" "));
    assert.deepEqual(decodePacket(raw), { ok: true, packet: p });
  }
});

test("rastgele 2000 plan gidip gelir", () => {
  for (let i = 0; i < 2000; i++) {
    const r = (min, max) => min + Math.floor(Math.random() * (max - min + 1));
    const params = [r(1, 9), r(1, 8), r(1, 366), r(1, 3), r(1, 20), r(0, 20), r(0, 20), r(0, 4), r(0, 65535)];
    const p = { channel: r(0, 255), seq: r(0, 255), template: "G", params };
    assert.deepEqual(decodePacket(encodePacket(p)), { ok: true, packet: p });
  }
});

test("tek karakter bozulması kontrol koduna takılır, plan açılmaz", () => {
  const raw = encodePacket(demo);
  const alphabet = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ.-:+=^!/*?&<>()[]{}@%$#";
  for (let i = 0; i < raw.length; i++)
    for (const ch of alphabet) {
      if (ch === raw[i]) continue;
      const bad = raw.slice(0, i) + ch + raw.slice(i + 1);
      assert.equal(decodePacket(bad).ok, false, bad);
    }
});

test("hatalı girişler doğru nedenle reddedilir", () => {
  assert.equal(decodePacket("kısa").reason, "bicim");
  assert.equal(decodePacket("4$({nM5TQq]y1").reason, "bicim");
  assert.equal(decodePacket("4$({nM5TQq] y").reason, "bicim");
  assert.equal(decodePacket("Y3|7|1|G|1|00").reason, "surum");
  assert.throws(() => encodePacket({ ...demo, params: [1, 4, 12, 2, 0, 0, 0, 3, 8492] }));
});

test("eski Y1 paketleri hâlâ açılır (eski .wav kayıtları, elle giriş)", () => {
  assert.deepEqual(decodePacket("Y1|7|1|G|1,4,12,2,10,5,5,3,8492|47"), { ok: true, packet: demo });
  assert.equal(decodePacket("Y1|7|1|G|1,4,12,2,10,5,5,3,8492|48").reason, "saglama");
  assert.deepEqual(decodePacket(` ${encodePacket(demo)}\n`), { ok: true, packet: demo });
});
