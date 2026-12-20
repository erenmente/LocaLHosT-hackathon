// Sunum için örnek 7 günlük haftalık program (W) ve WAV dosyaları.
// Paket öğretmen panelinin kullandığı kodla kurulur (src/lib/weekly-draft.ts), WAV ortak packetToWav ile üretilir,
// sonra her WAV dosyası okunup ggwave ile yeniden çözülür ve öğrenci uygulamasının alma koduyla açılır.
// Çalıştırma (ogrenci-app içinde): node --import ./tests/_hooks.mjs scripts/haftalik-demo-wav.mjs <çıktı klasörü>
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { decodeSamples, packetToWav } from "@shared/yanki/wave";
import { decodeWeekly } from "@shared/yanki/weekly";
import { findTopic } from "@shared/yanki/topics";
import { topicSupport, buildWeeklyDay } from "@shared/yanki/seed";
import { buildPacket, draftError, totalQuestions } from "../../src/lib/weekly-draft.ts";
import { emptyWeekly, receiveProgram } from "../src/state/weekly.ts";

const outDir = resolve(process.argv[2] ?? "demo-wav");
mkdirSync(outDir, { recursive: true });

// Gerçek konu kayıtları: matematik, Türkçe, fen; desteklenen soru sayıları
export const DEMO_DRAFT = {
  channel: 7,
  startDate: "2026-12-20",
  length: 7,
  seed: 2026,
  repeat: 3,
  days: [
    { topic: 5, questions: 10 }, // Toplamada elde (dört işlem, seviyeye uyarlanır)
    { topic: 41, questions: 5 }, // Eş anlamlı kelimeler (Türkçe bankası)
    { topic: 89, questions: 5 }, // Kuvvetin harekete ve şekle etkisi (fen bankası)
    { topic: 1, questions: 0 }, // Binlerden yüz binlere (yalnızca okuma)
    { topic: 17, questions: 10 }, // Bir çokluğun kesir kadarını bulmak (kesir)
    { topic: 46, questions: 5 }, // Okuduğumuz metni anlamak (Türkçe bankası)
    { topic: 83, questions: 0 }, // Dünya'nın iki hareketi (fen, yalnızca okuma)
  ],
};
const BROADCAST_IDS = [101, 102, 103];

const error = draftError(DEMO_DRAFT);
if (error) throw new Error(`Taslak geçersiz: ${error}`);

/** 16 bit PCM WAV → Float32 örnekler */
function readWav(path) {
  const buf = readFileSync(path);
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const rate = view.getUint32(24, true);
  const n = (buf.byteLength - 44) / 2;
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = view.getInt16(44 + i * 2, true) / 32768;
  return { samples: out, rate };
}

const report = [];
console.log(`Program: ${DEMO_DRAFT.days.length} gün, kanal ${DEMO_DRAFT.channel}, toplam ${totalQuestions(DEMO_DRAFT)} soru`);
DEMO_DRAFT.days.forEach((d, i) => {
  const s = topicSupport(d.topic);
  console.log(`  ${i + 1}. gün: [${findTopic(d.topic).subject}] ${findTopic(d.topic).title} · ${d.questions ? `${d.questions} soru (${s.source})` : "okuma dersi"}`);
});

for (const id of BROADCAST_IDS) {
  const { packet, text } = buildPacket(DEMO_DRAFT, id);
  const blob = await packetToWav(text, { repeat: DEMO_DRAFT.repeat });
  const file = resolve(outDir, `haftalik-kanal7-yayin${id}.wav`);
  writeFileSync(file, Buffer.from(await blob.arrayBuffer()));

  // Doğrulama: dosyadan geri oku, ggwave ile çöz
  const { samples, rate } = readWav(file);
  const heard = await decodeSamples(samples, rate);
  if (heard.length !== DEMO_DRAFT.repeat || heard.some((h) => h !== text)) throw new Error(`${file}: çözülen ${JSON.stringify(heard)}, beklenen ${text}`);
  const decoded = decodeWeekly(heard[0]);
  if (!decoded.ok || JSON.stringify(decoded.packet) !== JSON.stringify(packet)) throw new Error(`${file}: paket içeriği farklı`);
  // Öğrenci uygulaması programı açabiliyor mu, her gün beklenen soru sayısını üretiyor mu
  const r = receiveProgram(emptyWeekly(), "yerel", heard[0], DEMO_DRAFT.channel, 1000);
  if (r.status !== "yeni") throw new Error(`${file}: öğrenci uygulaması kabul etmedi (${r.status})`);
  DEMO_DRAFT.days.forEach((d, i) => {
    const plan = buildWeeklyDay(decoded.packet, i);
    if (plan.questions.length !== d.questions) throw new Error(`${file}: ${i + 1}. gün ${plan.questions.length} soru üretti`);
  });
  const seconds = (samples.length / rate).toFixed(1);
  console.log(`✓ ${file} · paket ${text} · yayın ${id} · ${seconds} sn · ${heard.length}/${DEMO_DRAFT.repeat} tekrar çözüldü`);
  report.push({ file, text, broadcastId: id, seconds: Number(seconds), decoded: heard.length });
}
writeFileSync(resolve(outDir, "dogrulama.json"), JSON.stringify({ draft: DEMO_DRAFT, wav: report }, null, 2));
