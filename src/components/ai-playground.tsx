"use client";

import { useState } from "react";
import { Alert, Button, Card, CardTitle, Textarea } from "@/components/ui";
import { useSpeechToText, useTextToSpeech } from "@/hooks/use-speech";
import { askAi, fileToAiImage } from "@/lib/ai-client";

/**
 * Altyapıyı test etmek için örnek kart: yazı/ses ile soru, isteğe bağlı görsel,
 * Claude cevabı ve sesli okuma. Gerçek özelliği yazarken bu dosyayı kopyalayıp uyarlayın.
 */
export function AiPlayground() {
  const [prompt, setPrompt] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const stt = useSpeechToText({ onDone: setPrompt });
  const tts = useTextToSpeech();

  const value = stt.listening ? stt.text : prompt;

  async function submit() {
    setLoading(true);
    setError("");
    setAnswer("");
    try {
      const images = file ? [await fileToAiImage(file)] : undefined;
      const res = await askAi({ prompt: value, images });
      setAnswer(res.text);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Hata");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="space-y-3">
      <CardTitle>Yapay zeka testi</CardTitle>
      <Textarea
        value={value}
        onChange={(e) => setPrompt(e.target.value)}
        placeholder="Bir soru yazın ya da mikrofona basın"
      />
      <input
        type="file"
        accept="image/*"
        capture="environment"
        onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        className="block w-full text-sm text-subtle file:mr-3 file:rounded-lg file:border-0 file:bg-muted file:px-3 file:py-2"
      />
      <div className="flex flex-wrap gap-2">
        <Button onClick={submit} loading={loading} disabled={!value.trim()}>
          Gönder
        </Button>
        {stt.supported && (
          <Button
            variant="secondary"
            onClick={() => {
              if (stt.listening) stt.stop();
              else stt.start();
            }}
          >
            {stt.listening ? "Dinlemeyi bitir" : "🎤 Sesle yaz"}
          </Button>
        )}
      </div>
      {stt.error && <Alert tone="danger">Mikrofon: {stt.error}</Alert>}
      {error && <Alert tone="danger">{error}</Alert>}
      {answer && (
        <div className="space-y-2 rounded-xl bg-muted p-3">
          <p className="whitespace-pre-wrap text-sm">{answer}</p>
          {tts.supported && (
            <Button size="sm" variant="secondary" onClick={() => (tts.speaking ? tts.cancel() : tts.say(answer))}>
              {tts.speaking ? "Durdur" : "🔊 Sesli oku"}
            </Button>
          )}
        </div>
      )}
    </Card>
  );
}
