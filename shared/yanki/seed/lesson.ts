import { lessonForPacket } from "../lessons";
import { decodePacket } from "../protocol";
import { buildDailyPlan } from "./plan";

/** Ses çözüldükten sonra çalışır. Dosya listesi sadece cihazdaki yerel kaynakları içerir. */
export function buildLesson(raw: string, channel: number, localFiles: readonly string[] = []) {
  const decoded = decodePacket(raw.trim());
  if (!decoded.ok || decoded.packet.channel !== channel) return null;
  const lesson = lessonForPacket(decoded.packet);
  if (!lesson) return null;
  const { no, title, skill, pdf, notes } = lesson;
  const content = localFiles.includes(pdf)
    ? { kind: "pdf" as const, path: pdf, source: lesson.source }
    : { kind: "notes" as const, notes };
  return {
    no, title, skill,
    steps: [
      { kind: "lesson", content },
      { kind: "practice", questions: buildDailyPlan(decoded.packet) },
    ] as const,
  };
}
