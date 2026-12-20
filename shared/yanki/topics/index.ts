import { decodePacket, type Packet } from "../protocol";
import { kazanimBul } from "../seed/kazanimlar";
import { mathTopics } from "./math";
import { scienceTopics } from "./science";
import { turkishTopics } from "./turkish";
import type { Topic } from "./types";

export type { Topic } from "./types";
export const TOPIC_VERSION = 1;
const GRADE = 4;

export const TOPICS: readonly Topic[] = [...mathTopics, ...turkishTopics, ...scienceTopics].map(text => {
  const entry = kazanimBul(text.no);
  if (!entry) throw new Error(`Tanımsız konu numarası: ${text.no}`);
  // MEB Türkçe 2019, s. 33. Eski bankada 41 için okuma stratejilerinin kodu kullanılmış.
  const skill = text.no === 41 ? "T.4.3.8" : entry.kod;
  return { ...text, subject: entry.ders, unit: entry.unite, skill, grade: GRADE };
});

export function findTopic(no: number) {
  return TOPICS.find(topic => topic.no === no);
}

/** Sadece konu kimliği taşır. Tohum ve soru sayısı kullanılmaz. */
export function createTopicPacket(channel: number, seq: number, topicNo: number): Packet {
  if (![channel, seq].every(value => Number.isInteger(value) && value >= 0 && value <= 255))
    throw new RangeError("Kanal ve paket numarası 0 ile 255 arasında tam sayı olmalı.");
  if (!findTopic(topicNo)) throw new RangeError("Konu bulunamadı.");
  return { channel, seq, template: "D", params: [TOPIC_VERSION, GRADE, topicNo] };
}

/** Alıcıda internet, API, PDF ve soru motoru gerektirmez. */
export function readTopic(raw: string, channel: number): Topic | null {
  const decoded = decodePacket(raw);
  if (!decoded.ok || decoded.packet.template !== "D" || decoded.packet.channel !== channel) return null;
  const [version, grade, no] = decoded.packet.params;
  if (version !== TOPIC_VERSION || grade !== GRADE) return null;
  return findTopic(no) ?? null;
}
