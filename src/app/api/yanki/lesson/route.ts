import { NextResponse } from "next/server";
import { createLessonPacket, LESSONS } from "@shared/yanki/lessons";
import { encodePacket } from "@shared/yanki/protocol";

export function GET() {
  const lessons = LESSONS.map(({ no, title, skill }) => ({ no, title, skill }));
  return NextResponse.json({ ok: true, lessons });
}

function badRequest(error: string) {
  return NextResponse.json({ ok: false, error }, { status: 400 });
}

export async function POST(request: Request) {
  let input: Parameters<typeof createLessonPacket>[0];
  try {
    input = await request.json();
  } catch {
    return badRequest("Geçersiz JSON.");
  }
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return badRequest("Ders bilgilerini bir JSON nesnesi olarak gönderin.");
  }

  try {
    const packet = createLessonPacket(input);
    return NextResponse.json({ ok: true, packet, raw: encodePacket(packet) });
  } catch (error) {
    if (error instanceof RangeError) return badRequest(error.message);
    throw error;
  }
}
