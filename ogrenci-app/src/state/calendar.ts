/**
 * Çevrimdışı takvim (A7): yayın gelmeyen günde telefon son plandan o günün planını kendisi türetir.
 * Aynı girdi her zaman aynı paketi verir (deterministik), böylece gün içinde uygulama yeniden açılınca
 * aynı sorular gelir.
 */
import { decodePacket, encodePacket } from "@shared/yanki/protocol";
import type { Packet } from "@shared/yanki/protocol";

const DAY_MS = 86_400_000;
const MAX_DAY = 366;

const pad = (n: number) => String(n).padStart(2, "0");

/** "YYYY-MM-DD", yerel saate göre */
export function todayKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** "YYYY-MM-DD" → UTC gece yarısı (yaz saati kaymasından etkilenmez). Geçersizse NaN. */
function toUtc(key: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  return m ? Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : NaN;
}

/** b - a gün olarak. Tarih geçersizse NaN. */
export function daysBetween(a: string, b: string): number {
  return Math.round((toUtc(b) - toUtc(a)) / DAY_MS);
}

/**
 * Son paket G (günlük plan) türündeyse ve bugün son tarihten sonraysa yeni günün paketini üretir:
 * gun = min(366, gun + fark), tohum = (tohum * 31 + fark * 7919) % 65536, diğer değerler aynı.
 * G değilse, fark <= 0 ise ya da paket/tarih bozuksa null.
 */
export function nextOfflinePacket(
  lastPacketRaw: string,
  lastDate: string,
  today: string,
): { packet: Packet; raw: string } | null {
  const decoded = decodePacket(lastPacketRaw);
  if (!decoded.ok || decoded.packet.template !== "G") return null;
  const diff = daysBetween(lastDate, today);
  if (!Number.isFinite(diff) || diff <= 0) return null;

  const params = [...decoded.packet.params];
  params[2] = Math.min(MAX_DAY, params[2] + diff);
  params[8] = (params[8] * 31 + diff * 7919) % 65536;
  const packet: Packet = { ...decoded.packet, params };
  try {
    return { packet, raw: encodePacket(packet) };
  } catch {
    return null;
  }
}
