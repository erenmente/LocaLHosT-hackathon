import { lessonForPacket } from "@shared/yanki/lessons";
import { decodePacket } from "@shared/yanki/protocol";
import { readTopic } from "@shared/yanki/topics";
import type { SavedState } from "./storage";

/** Telefondaki içerik kütüphanesinin sürümü (paketteki "kutuphane" değeri). */
export const LIBRARY_VERSION = 1;

/** Yalnız kabul edilen yayın aktarılır. Takvim planları seenPackets listesine girmez. */
export function relayPacket(saved: SavedState): string | null {
  const raw = saved.session?.packetRaw;
  if (!raw || !saved.seenPackets.includes(raw) || raw !== raw.trim()) return null;

  // Eski çözücü sağlama değerinden sonraki ek metni de kabul edebilir.
  if (raw.startsWith("Y1|") && !/^Y1\|\d{1,3}\|\d{1,3}\|[GT]\|\d+(,\d+)*\|[\da-fA-F]{2}$/.test(raw)) return null;
  const decoded = decodePacket(raw);
  if (!decoded.ok) return null;
  const { packet } = decoded;
  if (packet.channel !== saved.channel || packet.channel > 255 || packet.seq > 255) return null;
  if (packet.params[0] !== LIBRARY_VERSION) return null;
  if (packet.template === "G" || lessonForPacket(packet)) return raw;
  return null;
}

/**
 * Konu anlatımı (D) aktarımı: yalnızca alınan özgün paket metni gönderilir.
 * Oturum, ilerleme ve seviye kaydı okunmaz, değişmez. Konu telefondaki 48 konudan biri değilse yayın yapılmaz.
 */
export function relayTopicPacket(raw: string | null, channel: number | null): string | null {
  if (!raw || channel === null || raw !== raw.trim()) return null;
  if (raw.startsWith("Y1|") && !/^Y1\|\d{1,3}\|\d{1,3}\|D\|\d+(,\d+)*\|[\da-fA-F]{2}$/.test(raw)) return null;
  return readTopic(raw, channel) ? raw : null;
}
