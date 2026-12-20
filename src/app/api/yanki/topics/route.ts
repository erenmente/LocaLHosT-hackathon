import { encodePacket } from "@shared/yanki/protocol";
import { createTopicPacket, findTopic, TOPICS, TOPIC_VERSION } from "@shared/yanki/topics";

function error(message: string, status = 400) {
  return Response.json({ ok: false, error: message }, { status });
}

export function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const no = params.get("no");
  if (no !== null) {
    if (!/^[1-9]\d*$/.test(no)) return error("Geçersiz konu numarası.");
    const topic = findTopic(Number(no));
    return topic ? Response.json({ ok: true, version: TOPIC_VERSION, topic }) : error("Konu bulunamadı.", 404);
  }
  const subject = params.get("subject");
  const topics = TOPICS.filter(t => subject === null || t.subject === subject)
    .map(({ no, grade, subject, unit, skill, title }) => ({ no, grade, subject, unit, skill, title }));
  if (!topics.length) return error("Ders mat, turkce veya fen olmalı.");
  return Response.json({ ok: true, version: TOPIC_VERSION, topics });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body) ||
      Object.keys(body).some(key => !["channel", "seq", "topicNo"].includes(key)))
    return error("Yalnızca channel, seq ve topicNo gönderin.");
  try {
    const packet = createTopicPacket(body.channel, body.seq, body.topicNo);
    return Response.json({ ok: true, packet, raw: encodePacket(packet) });
  } catch (e) {
    if (e instanceof RangeError) return error(e.message);
    throw e;
  }
}
