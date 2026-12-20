import { lessonForPacket } from "@shared/yanki/lessons";
import { decodePacket } from "@shared/yanki/protocol";
import type { SavedState } from "./storage";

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
