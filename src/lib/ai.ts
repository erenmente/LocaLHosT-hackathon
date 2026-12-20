import "server-only";
import Anthropic from "@anthropic-ai/sdk";

/**
 * Tüm LLM çağrıları bu dosyadan geçer. Sağlayıcı .env'den seçilir:
 *   LLM_PROVIDER=ollama (varsayılan, yerel ve internetsiz) | anthropic
 *   Ollama: OLLAMA_URL (varsayılan http://localhost:11434), OLLAMA_MODEL (varsayılan gemma3:4b),
 *           OLLAMA_TIMEOUT_MS (varsayılan 20000)
 *   Anthropic: ANTHROPIC_API_KEY, LLM_MODEL (varsayılan claude-opus-5-5),
 *              LLM_EFFORT (low|medium|high), LLM_MAX_TOKENS
 */
const PROVIDER: "ollama" | "anthropic" = process.env.LLM_PROVIDER === "anthropic" ? "anthropic" : "ollama";
const MODEL = process.env.LLM_MODEL || "claude-opus-5-5";
const EFFORT = (process.env.LLM_EFFORT || "low") as "low" | "medium" | "high";
const MAX_TOKENS = Number(process.env.LLM_MAX_TOKENS || 4000);

const OLLAMA_URL = (process.env.OLLAMA_URL || "http://localhost:11434").replace(/\/+$/, "");
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || "gemma3:4b";
const OLLAMA_TIMEOUT_MS = Number(process.env.OLLAMA_TIMEOUT_MS || 20000);

/** Ollama için her zaman true (sunucu çalışmıyorsa çağrı 503 döner). */
export const isAiConfigured = PROVIDER === "ollama" || Boolean(process.env.ANTHROPIC_API_KEY);

/** Arayüzde göstermek için: hangi sağlayıcı ve model kullanılıyor. */
export const aiProviderInfo = {
  provider: PROVIDER,
  model: PROVIDER === "ollama" ? OLLAMA_MODEL : MODEL,
} as const;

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

/** Metin (+ isteğe bağlı görsel) gönderir, modelin cevabını döndürür. */
export async function ask(options: AskOptions): Promise<AskResult> {
  return PROVIDER === "ollama" ? askOllama(options) : askAnthropic(options);
}

/** Yerel Ollama sunucusu (/api/chat). Ek paket gerekmez. */
async function askOllama({ prompt, system, images = [], json, maxTokens }: AskOptions): Promise<AskResult> {
  const userMessage: { role: "user"; content: string; images?: string[] } = {
    role: "user",
    content: json ? `${prompt}\n\nSadece geçerli JSON döndür, başka metin yazma.` : prompt,
  };
  // Ollama görselleri base64 dizi olarak alır (görsel destekli modellerde işe yarar)
  if (images.length) userMessage.images = images.map((img) => img.data);

  let response: Response;
  try {
    response = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: OLLAMA_MODEL,
        messages: [{ role: "system", content: system ?? "Türkçe, sade ve yaşa uygun bir dille cevap ver." }, userMessage],
        format: json ? "json" : undefined,
        stream: false,
        // Aynı soru her seferinde aynı cevabı versin diye rastgelelik kapalı
        options: { temperature: 0, seed: 42, ...(maxTokens ? { num_predict: maxTokens } : {}) },
      }),
      signal: AbortSignal.timeout(OLLAMA_TIMEOUT_MS),
    });
  } catch (error) {
    const name = (error as { name?: string })?.name;
    if (name === "TimeoutError" || name === "AbortError")
      throw new AiError(`Ollama ${Math.round(OLLAMA_TIMEOUT_MS / 1000)} saniyede cevap vermedi.`, 504);
    throw new AiError("Ollama'ya ulaşılamadı. Laptopta `ollama serve` çalışıyor mu?", 503);
  }

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    if (response.status === 404)
      throw new AiError(`Ollama modeli bulunamadı: ${OLLAMA_MODEL}. Önce \`ollama pull ${OLLAMA_MODEL}\` çalıştırın.`, 503);
    throw new AiError(`Ollama hatası (${response.status}): ${detail.slice(0, 200)}`, 502);
  }

  let data: { message?: { content?: string } };
  try {
    data = await response.json();
  } catch {
    throw new AiError("Ollama'dan okunamayan cevap geldi.", 502);
  }
  const text = (data.message?.content ?? "").trim();
  if (!json) return { text };
  return { text, json: parseJson(text) };
}

async function askAnthropic({ prompt, system, images = [], json, maxTokens }: AskOptions): Promise<AskResult> {
  if (!process.env.ANTHROPIC_API_KEY) throw new AiError("ANTHROPIC_API_KEY tanımlı değil (.env.local).", 503);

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
