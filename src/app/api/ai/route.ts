import { NextResponse } from "next/server";
import { AiError, ask, type AiImage } from "@/lib/ai";

export const maxDuration = 60; // Vercel: uzun cevaplar için süre

type Body = {
  prompt?: string;
  system?: string;
  images?: AiImage[];
  json?: boolean;
};

/**
 * POST /api/ai
 * { prompt, system?, images?: [{ data(base64), mediaType }], json? }
 * -> { text, json? }
 * İstemciden çağırmak için: src/lib/ai-client.ts > askAi()
 */
export async function POST(request: Request) {
  let body: Body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz JSON." }, { status: 400 });
  }
  if (!body.prompt?.trim()) {
    return NextResponse.json({ error: "prompt zorunlu." }, { status: 400 });
  }

  try {
    const result = await ask({
      prompt: body.prompt,
      system: body.system,
      images: body.images,
      json: body.json,
    });
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof AiError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error(error);
    return NextResponse.json({ error: "Beklenmeyen hata." }, { status: 500 });
  }
}
