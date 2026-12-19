/**
 * YANKI ses paketi sözleşmesi (ORTAK DOSYA).
 * Öğretmen tarafı encodePacket ile paket üretir, öğrenci tarafı decodePacket ile çözer.
 * Biçim: Y1|<kanal>|<paket>|<tür>|<p1,p2,...>|<crc8 hex>
 * Örnek: Y1|7|1|G|1,4,12,2,10,5,5,3,8492|47
 * Hem öğretmen paneli (Next.js) hem öğrenci APK'sı (ogrenci-app) bu dosyayı kullanır.
 * Ayrıntı: docs/02-mimari.md. Değiştirmeden önce ekibe haber verin.
 */

export const PACKET_VERSION = "Y1";

export type TemplateCode = "G" | "T";

type ParamSpec = { name: string; min: number; max: number };

export type TemplateSpec = {
  code: TemplateCode;
  /** Arayüzde görünen ad */
  label: string;
  params: ParamSpec[];
};

/** Öğrenci uygulamasında yüklü paket türleri. Yeni tür buraya ve shared/yanki/seed altına eklenir. */
export const TEMPLATES: Record<TemplateCode, TemplateSpec> = {
  // Günlük plan: telefon bu değerlerle o günün derslerini kütüphaneden üretir
  G: {
    code: "G",
    label: "Günlük plan",
    params: [
      { name: "kutuphane", min: 1, max: 9 }, // içerik kütüphanesi sürümü
      { name: "sinif", min: 1, max: 8 },
      { name: "gun", min: 1, max: 366 },
      { name: "zorluk", min: 1, max: 3 },
      { name: "matSayisi", min: 0, max: 20 },
      { name: "turkceSayisi", min: 0, max: 20 },
      { name: "fenSayisi", min: 0, max: 20 },
      { name: "odak", min: 0, max: 4 }, // 0 yok, 1 toplama, 2 çıkarma, 3 çarpma, 4 bölme
      { name: "tohum", min: 0, max: 65535 },
    ],
  },
  // Telafi: tek bir kazanım için ek alıştırma (P2)
  T: {
    code: "T",
    label: "Telafi alıştırması",
    params: [
      { name: "kutuphane", min: 1, max: 9 },
      { name: "sinif", min: 1, max: 8 },
      { name: "kazanim", min: 1, max: 255 }, // kütüphanedeki kazanım numarası
      { name: "soruSayisi", min: 1, max: 20 },
      { name: "tohum", min: 0, max: 65535 },
    ],
  },
};

export type Packet = {
  channel: number;
  seq: number;
  template: TemplateCode;
  params: number[];
};

export type DecodeResult =
  | { ok: true; packet: Packet }
  | { ok: false; reason: "bicim" | "surum" | "saglama" | "sablon" | "parametre"; message: string };

/** CRC-8 (polinom 0x07). Bozuk paketin sessizce açılmasını önler. */
export function crc8(text: string): number {
  let crc = 0;
  for (const byte of new TextEncoder().encode(text)) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = crc & 0x80 ? ((crc << 1) ^ 0x07) & 0xff : (crc << 1) & 0xff;
  }
  return crc;
}

/** Şablon ve parametreler katalog aralıklarına uyuyor mu? Hata mesajı döner, uygunsa null. */
export function validateParams(template: string, params: number[]): string | null {
  const spec = TEMPLATES[template as TemplateCode];
  if (!spec) return `Bilinmeyen şablon: ${template}`;
  if (params.length !== spec.params.length)
    return `${spec.label} için ${spec.params.length} parametre gerekli, ${params.length} geldi.`;
  for (let i = 0; i < params.length; i++) {
    const { name, min, max } = spec.params[i];
    const v = params[i];
    if (!Number.isInteger(v) || v < min || v > max) return `${name} ${min}–${max} arasında olmalı (gelen: ${v}).`;
  }
  // Şablona özel kurallar
  if (template === "G" && params[4] + params[5] + params[6] === 0) return "Plan en az bir soru içermeli.";
  return null;
}

export function encodePacket(p: Packet): string {
  const error = validateParams(p.template, p.params);
  if (error) throw new Error(error);
  const body = [PACKET_VERSION, p.channel & 0xff, p.seq & 0xff, p.template, p.params.join(",")].join("|");
  return `${body}|${crc8(body).toString(16).toUpperCase().padStart(2, "0")}`;
}

export function decodePacket(raw: string): DecodeResult {
  const parts = raw.trim().split("|");
  if (parts.length !== 6) return { ok: false, reason: "bicim", message: "Paket biçimi tanınmadı." };
  const [version, channel, seq, template, params, checksum] = parts;
  if (version !== PACKET_VERSION)
    return { ok: false, reason: "surum", message: "Bu paket farklı bir sürümden. Uygulamayı güncelleyin." };
  const body = parts.slice(0, 5).join("|");
  if (parseInt(checksum, 16) !== crc8(body))
    return { ok: false, reason: "saglama", message: "Paket bozuk geldi, tekrar dinleniyor." };
  if (!(template in TEMPLATES))
    return { ok: false, reason: "sablon", message: "Bu etkinlik şablonu cihazda yüklü değil." };
  const nums = params === "" ? [] : params.split(",").map(Number);
  const error = validateParams(template, nums);
  if (error) return { ok: false, reason: "parametre", message: error };
  return {
    ok: true,
    packet: { channel: Number(channel), seq: Number(seq), template: template as TemplateCode, params: nums },
  };
}

/** Aynı tohum her cihazda aynı sayı dizisini üretir (mulberry32). 0 ile 1 arası döner. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

