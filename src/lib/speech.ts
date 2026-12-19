"use client";

/**
 * Tarayıcının yerleşik Web Speech API'si ile ses yardımcıları (ücretsiz, anahtar gerekmez).
 * - Metinden sese (TTS): çoğu tarayıcıda çalışır.
 * - Sesten metne (STT): Chrome/Edge/Safari'de çalışır, Firefox'ta yok.
 */

export const DEFAULT_LANG = "tr-TR";

export const isTtsSupported = () => typeof window !== "undefined" && "speechSynthesis" in window;

type RecognitionCtor = new () => SpeechRecognitionLike;
type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};

function getRecognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export const isSttSupported = () => getRecognitionCtor() !== null;

/** Metni sesli okur. Bitince resolve olur. */
export function speak(text: string, opts: { lang?: string; rate?: number; pitch?: number } = {}) {
  return new Promise<void>((resolve, reject) => {
    if (!isTtsSupported()) return reject(new Error("Bu tarayıcı sesli okumayı desteklemiyor."));
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = opts.lang ?? DEFAULT_LANG;
    u.rate = opts.rate ?? 1;
    u.pitch = opts.pitch ?? 1;
    const voice = window.speechSynthesis.getVoices().find((v) => v.lang === u.lang);
    if (voice) u.voice = voice;
    u.onend = () => resolve();
    u.onerror = (e) => (e.error === "canceled" || e.error === "interrupted" ? resolve() : reject(new Error(e.error)));
    window.speechSynthesis.speak(u);
  });
}

export function stopSpeaking() {
  if (isTtsSupported()) window.speechSynthesis.cancel();
}

/**
 * Mikrofonu dinler. onText her güncellemede (ara sonuçlar dahil) tüm metni verir.
 * Döndürdüğü fonksiyonu çağırınca dinleme durur.
 */
export function listen(opts: {
  onText: (text: string, isFinal: boolean) => void;
  onEnd?: () => void;
  onError?: (error: string) => void;
  lang?: string;
  continuous?: boolean;
}): () => void {
  const Ctor = getRecognitionCtor();
  if (!Ctor) {
    opts.onError?.("Bu tarayıcı sesle yazmayı desteklemiyor (Chrome deneyin).");
    return () => {};
  }
  const rec = new Ctor();
  rec.lang = opts.lang ?? DEFAULT_LANG;
  rec.continuous = opts.continuous ?? false;
  rec.interimResults = true;
  let finalText = "";
  rec.onresult = (e) => {
    let interim = "";
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i];
      if (r.isFinal) finalText += r[0].transcript;
      else interim += r[0].transcript;
    }
    opts.onText((finalText + interim).trim(), interim === "");
  };
  rec.onerror = (e) => opts.onError?.(e.error);
  rec.onend = () => opts.onEnd?.();
  rec.start();
  return () => rec.stop();
}
