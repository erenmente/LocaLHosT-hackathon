// shared/yanki/wave.ts: gerçek ggwave (WASM) ile Node'da gidiş-dönüş testleri.
// ggwave importu tests/_hooks.mjs ile ogrenci-app/node_modules/ggwave'e yönlendirilir.
import { test } from "node:test";
import assert from "node:assert/strict";
import { encodePacket, encodePacketLong, decodePacket, seededRandom } from "@shared/yanki/protocol";
import { encodeToSamples, decodeSamples, packetToWav } from "@shared/yanki/wave";

// Gerçekçi bir günlük plan paketi (kısa Y2 biçimi, 12 karakter)
const PLAN = { channel: 7, seq: 1, template: "G", params: [1, 4, 12, 2, 10, 5, 5, 3, 8492] };
const PACKET = encodePacket(PLAN);
const LONG_PACKET = encodePacketLong(PLAN); // eski Y1, 34 karakter

/** Deterministik beyaz gürültü (±amp). */
function noise(length, amp, seed) {
  const rnd = seededRandom(seed);
  const out = new Float32Array(length);
  for (let i = 0; i < length; i++) out[i] = (rnd() * 2 - 1) * amp;
  return out;
}

function concat(...parts) {
  const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

test("paket 12 karakter ve geçerli", () => {
  assert.equal(PACKET.length, 12);
  assert.equal(decodePacket(PACKET).ok, true);
});

test("O2 ölçüm: kısa paket eski 34 karakterlikten kısa sürer, ikisi de çözülür", async (t) => {
  const rate = 48000;
  const short = await encodeToSamples(PACKET, rate);
  const long = await encodeToSamples(LONG_PACKET, rate);
  t.diagnostic(`O2 karşılaştırma: ${LONG_PACKET.length} karakter = ${(long.length / rate).toFixed(2)} sn, ${PACKET.length} karakter = ${(short.length / rate).toFixed(2)} sn (tek tekrar)`);
  assert.ok(short.length < long.length);
  assert.deepEqual(await decodeSamples(long, rate), [LONG_PACKET]);
  assert.equal(decodePacket(LONG_PACKET).ok, true);
});

test("48 kHz: encodeToSamples → decodeSamples aynı metni verir (ses süresi ölçümü)", async (t) => {
  const samples = await encodeToSamples(PACKET, 48000);
  assert.ok(samples instanceof Float32Array);
  const seconds = samples.length / 48000;
  t.diagnostic(`O2 ölçüm: ${PACKET.length} karakterlik paket = ${samples.length} örnek @48000 Hz = ${seconds.toFixed(2)} sn (tek tekrar)`);
  t.diagnostic(`3 tekrar + 2×0,5 sn ara ≈ ${(seconds * 3 + 1).toFixed(1)} sn`);
  let peak = 0;
  for (const s of samples) peak = Math.max(peak, Math.abs(s));
  assert.ok(peak > 0.1 && peak <= 1, `tepe genliği makul olmalı (gelen ${peak})`);
  assert.deepEqual(await decodeSamples(samples, 48000), [PACKET]);
});

test("44,1 kHz: gidiş-dönüş", async (t) => {
  const samples = await encodeToSamples(PACKET, 44100);
  t.diagnostic(`44100 Hz: ${samples.length} örnek = ${(samples.length / 44100).toFixed(2)} sn`);
  assert.deepEqual(await decodeSamples(samples, 44100), [PACKET]);
});

test("gürültü ve sessizlik arasında iki tekrar: ikisi de çözülür", async () => {
  const rate = 48000;
  const once = await encodeToSamples(PACKET, rate);
  const recording = concat(
    new Float32Array(rate), // 1 sn sessizlik
    noise(rate / 2, 0.03, 1),
    once,
    noise(rate / 2, 0.03, 2),
    once,
    new Float32Array(rate / 2),
  );
  // Sinyalin üstüne de hafif gürültü bindir (oda sesi)
  const room = noise(recording.length, 0.02, 3);
  for (let i = 0; i < recording.length; i++) recording[i] += room[i];
  const found = await decodeSamples(recording, rate);
  assert.deepEqual(found, [PACKET, PACKET]);
});

test("44,1 kHz kayıt (gürültülü, 2 tekrar): çözülür — Android'in yaygın hızı", async () => {
  // Not: ggwave'in kendi 44,1 kHz giriş dönüştürücüsü 1024/2048'lik bloklarda çözemiyordu;
  // wave.ts girişi önce 48 kHz'e çevirir. Bu test o düzeltmeyi korur.
  const rate = 44100;
  const once = await encodeToSamples(PACKET, rate);
  const gap = new Float32Array(Math.round(rate * 0.5));
  const recording = concat(noise(rate, 0.03, 4), once, gap, once, noise(rate / 2, 0.03, 5));
  const room = noise(recording.length, 0.02, 6);
  for (let i = 0; i < recording.length; i++) recording[i] += room[i];
  assert.deepEqual(await decodeSamples(recording, rate), [PACKET, PACKET]);
});

test("48 kHz'de üretilip 44,1 kHz'de kaydedilmiş ses (öğretmen laptopu → telefon)", async () => {
  // Basit doğrusal yeniden örnekleme ile hoparlör→mikrofon hız farkını taklit et
  const src = await encodeToSamples(PACKET, 48000);
  const n = Math.floor((src.length * 44100) / 48000);
  const rec = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = (i * 48000) / 44100;
    const j = Math.floor(t);
    rec[i] = (src[j] ?? 0) * (1 - (t - j)) + (src[j + 1] ?? 0) * (t - j);
  }
  assert.deepEqual(await decodeSamples(rec, 44100), [PACKET]);
});

test("yalnızca gürültü: hiçbir şey çözülmez", async () => {
  assert.deepEqual(await decodeSamples(noise(48000 * 2, 0.1, 9), 48000), []);
});

test("geçersiz metin reddedilir", async () => {
  await assert.rejects(encodeToSamples(""), /boş/);
  await assert.rejects(encodeToSamples("Çğü"), /ASCII/);
  await assert.rejects(encodeToSamples("x".repeat(141)), /140/);
});

test("packetToWav: RIFF başlığı, örnek sayısı ve içeriği çözülebilir", async () => {
  const rate = 48000;
  const once = await encodeToSamples(PACKET, rate);
  const blob = await packetToWav(PACKET); // varsayılan 3 tekrar
  assert.equal(blob.type, "audio/wav");
  const view = new DataView(await blob.arrayBuffer());
  const tag = (o) => String.fromCharCode(...new Uint8Array(view.buffer, o, 4));
  assert.equal(tag(0), "RIFF");
  assert.equal(view.getUint32(4, true), blob.size - 8);
  assert.equal(tag(8), "WAVE");
  assert.equal(tag(12), "fmt ");
  assert.equal(view.getUint32(16, true), 16);
  assert.equal(view.getUint16(20, true), 1, "PCM");
  assert.equal(view.getUint16(22, true), 1, "mono");
  assert.equal(view.getUint32(24, true), rate);
  assert.equal(view.getUint32(28, true), rate * 2);
  assert.equal(view.getUint16(32, true), 2);
  assert.equal(view.getUint16(34, true), 16);
  assert.equal(tag(36), "data");
  const dataSize = view.getUint32(40, true);
  assert.equal(dataSize, blob.size - 44);
  // 3 tekrar + baş/son ve 2 ara sessizlik (her biri 0,5 sn)
  const gap = rate / 2;
  assert.equal(dataSize / 2, once.length * 3 + gap * 4);

  // 16 bit PCM'i geri çevirip çöz: 3 tekrarın üçü de gelmeli
  const pcm = new Float32Array(dataSize / 2);
  for (let i = 0; i < pcm.length; i++) pcm[i] = view.getInt16(44 + i * 2, true) / 0x8000;
  assert.deepEqual(await decodeSamples(pcm, rate), [PACKET, PACKET, PACKET]);
});

test("packetToWav repeat: 1", async () => {
  const once = await encodeToSamples(PACKET, 48000);
  const blob = await packetToWav(PACKET, { repeat: 1 });
  assert.equal((blob.size - 44) / 2, once.length + 48000); // baş + son 0,5'er sn
});
