import "server-only";
import Anthropic from "@anthropic-ai/sdk";

/**
 * Tüm LLM çağrıları bu dosyadan geçer. Model/anahtar .env'den gelir:
 *   ANTHROPIC_API_KEY, LLM_MODEL (varsayılan claude-opus-5-5),
 *   LLM_EFFORT (low|medium|high), LLM_MAX_TOKENS
 */
const MODEL = process.env.LLM_MODEL || "claude-opus-5-5";
const EFFORT = (process.env.LLM_EFFORT || "low") as "low" | "medium" | "high";
const MAX_TOKENS = Number(process.env.LLM_MAX_TOKENS || 4000);

export const isAiConfigured = Boolean(process.env.ANTHROPIC_API_KEY);

let client: Anthropic | null = null;
function getClient() {
  client ??= new Anthropic(); // ANTHROPIC_API_KEY'i ortamdan okur
  return client;
}

export type AiImage = {
  /** base64 (data: öneki olmadan) */
  data: string;
  mediaType: "image/png" | "image/jpeg" | "image/webp" | "image/gif";
};

export type AskOptions = {
  prompt: string;
  /** Rol / görev tanımı, ör. "Sen bir 5. sınıf matematik öğretmenisin." */
  system?: string;
  images?: AiImage[];
  /** JSON çıktı istiyorsanız true verin; cevap JSON.parse edilmeye çalışılır. */
  json?: boolean;
  maxTokens?: number;
};

export type AskResult = { text: string; json?: unknown };

export class AiError extends Error {
  constructor(message: string, public status = 500) {
    super(message);
  }
}

/** Metin (+ isteğe bağlı görsel) gönderir, Claude'un cevabını döndürür. */
export async function ask({ prompt, system, images = [], json, maxTokens }: AskOptions): Promise<AskResult> {
  if (!isAiConfigured) throw new AiError("ANTHROPIC_API_KEY tanımlı değil (.env.local).", 503);

  const content: Anthropic.Beta.BetaContentBlockParam[] = [
    ...images.map(
      (img): Anthropic.Beta.BetaContentBlockParam => ({
        type: "image",
        source: { type: "base64", media_type: img.mediaType, data: img.data },
      }),
    ),
    {
      type: "text",
      text: json ? `${prompt}\n\nSadece geçerli JSON döndür, başka metin yazma.` : prompt,
    },
  ];

  try {
    const response = await getClient().beta.messages.create({
      model: MODEL,
      max_tokens: maxTokens ?? MAX_TOKENS,
      system: system ?? "Türkçe, sade ve yaşa uygun bir dille cevap ver.",
      output_config: { effort: EFFORT },
      // Güvenlik filtresi reddederse sunucu tarafında başka modelle tekrar dener
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      messages: [{ role: "user", content }],
    });

    if (response.stop_reason === "refusal") throw new AiError("Model bu isteği yanıtlamadı.", 422);

    const text = response.content
      .map((b) => (b.type === "text" ? b.text : ""))
      .join("")
      .trim();

    if (!json) return { text };
    return { text, json: parseJson(text) };
  } catch (error) {
    if (error instanceof AiError) throw error;
    if (error instanceof Anthropic.AuthenticationError) throw new AiError("API anahtarı geçersiz.", 401);
    if (error instanceof Anthropic.RateLimitError) throw new AiError("Çok fazla istek, biraz bekleyin.", 429);
    if (error instanceof Anthropic.BadRequestError) throw new AiError("Geçersiz istek: " + error.message, 400);
    if (error instanceof Anthropic.APIError) throw new AiError(`API hatası (${error.status}).`, 502);
    throw error;
  }
}

function parseJson(text: string): unknown {
  const cleaned = text.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
  try {
    return JSON.parse(cleaned);
  } catch {
    return undefined;
  }
}
