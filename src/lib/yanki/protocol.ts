/**
 * YANKI ses paketi sözleşmesi (ORTAK DOSYA).
 * Öğretmen tarafı encodePacket ile paket üretir, öğrenci tarafı decodePacket ile çözer.
 * Biçim: Y1|<oturum>|<paket>|<şablon>|<p1,p2,...>|<crc8 hex>
 * Örnek: Y1|7|1|K|8,3,5,42|6E
 * Ayrıntı: docs/02-mimari.md. Değiştirmeden önce ekibe haber verin.
 */

export const PACKET_VERSION = "Y1";

export type TemplateCode = "K" | "A" | "S";

type ParamSpec = { name: string; min: number; max: number };

export type TemplateSpec = {
  code: TemplateCode;
  /** Arayüzde görünen ad */
  label: string;
  params: ParamSpec[];
};

/** Öğrenci uygulamasında yüklü şablonlar. Yeni şablon buraya ve activities/ altına eklenir. */
export const TEMPLATES: Record<TemplateCode, TemplateSpec> = {
  K: {
    code: "K",
    label: "Kesir pizzası",
    params: [
      { name: "payda", min: 2, max: 12 },
      { name: "pay", min: 0, max: 12 },
      { name: "soruSayisi", min: 1, max: 10 },
      { name: "tohum", min: 0, max: 255 },
    ],
  },
  A: {
    code: "A",
    label: "Dört işlem alıştırması",
    params: [
      { name: "islem", min: 1, max: 4 }, // 1 toplama, 2 çıkarma, 3 çarpma, 4 bölme
      { name: "sinif", min: 1, max: 8 },
      { name: "zorluk", min: 1, max: 3 },
      { name: "soruSayisi", min: 1, max: 10 },
      { name: "tohum", min: 0, max: 255 },
    ],
  },
  S: {
    code: "S",
    label: "Sayı doğrusu",
    params: [
      { name: "baslangic", min: -100, max: 100 },
      { name: "bitis", min: -100, max: 100 },
      { name: "isaretli", min: -100, max: 100 },
    ],
  },
};

export type Packet = {
  session: number;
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
  if (template === "K" && params[1] > params[0]) return "Pay, paydadan büyük olamaz.";
  if (template === "S" && params[0] >= params[1]) return "Başlangıç, bitişten küçük olmalı.";
  if (template === "S" && (params[2] < params[0] || params[2] > params[1])) return "İşaretli sayı aralıkta olmalı.";
  return null;
}

export function encodePacket(p: Packet): string {
  const error = validateParams(p.template, p.params);
  if (error) throw new Error(error);
  const body = [PACKET_VERSION, p.session & 0xff, p.seq & 0xff, p.template, p.params.join(",")].join("|");
  return `${body}|${crc8(body).toString(16).toUpperCase().padStart(2, "0")}`;
}

export function decodePacket(raw: string): DecodeResult {
  const parts = raw.trim().split("|");
  if (parts.length !== 6) return { ok: false, reason: "bicim", message: "Paket biçimi tanınmadı." };
  const [version, session, seq, template, params, checksum] = parts;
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
    packet: { session: Number(session), seq: Number(seq), template: template as TemplateCode, params: nums },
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

/** Cevap QR'ı: C|<oturum>|<paket veya *>|<öğrenci no>|<cevap> */
export function encodeAnswer(session: number, seq: number | "*", student: string, answer: string): string {
  return ["C", session, seq, student, answer].join("|");
}

export function decodeAnswer(raw: string) {
  const [tag, session, seq, student, answer] = raw.trim().split("|");
  if (tag !== "C" || !student || !answer) return null;
  return { session: Number(session), seq: seq === "*" ? ("*" as const) : Number(seq), student, answer };
}
