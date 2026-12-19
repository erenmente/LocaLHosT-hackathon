"use client";

/**
 * Kesir dersi (T paketi) için panel parçaları. plan-studio.tsx bunları kullanır;
 * ayrı dosyada tutuldu ki panel tasarımı değişirken kolay birleşsin.
 */
import type { Question } from "@shared/yanki/seed";
import { Card, CardTitle } from "@/components/ui";
import { cn } from "@/lib/cn";
import { QuestionItem } from "./plan-studio";

/** Yayın türü: günlük plan (G paketi) ya da tek konu kesir dersi (T paketi). */
export type Mode = "plan" | "ders";

/** Günlük plan ↔ kesir dersi seçimi. */
export function ModeSwitch({ mode, onChange }: { mode: Mode; onChange: (m: Mode) => void }) {
  const options: { value: Mode; label: string; hint: string }[] = [
    { value: "plan", label: "Günlük plan", hint: "Matematik, Türkçe, fen soruları" },
    { value: "ders", label: "Kesir dersi", hint: "Konu notları + alıştırma" },
  ];
  return (
    <div role="tablist" aria-label="Yayın türü" className="grid grid-cols-2 gap-1 rounded-2xl bg-muted p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={mode === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "rounded-xl px-4 py-3 text-left transition",
            mode === o.value ? "bg-white shadow-sm" : "text-subtle hover:text-foreground",
          )}
        >
          <span className="block text-lg font-semibold">{o.label}</span>
          <span className="block text-sm text-subtle">{o.hint}</span>
        </button>
      ))}
    </div>
  );
}

/** Öğrencinin göreceği ders: önce konu notları, sonra alıştırmalar. */
export function LessonPreview({ notes, questions }: { notes: readonly string[]; questions: Question[] }) {
  return (
    <Card className="p-6">
      <CardTitle className="mb-1">Öğrencinin göreceği ders</CardTitle>
      <p className="mb-4 text-sm text-subtle">Önce bu notlar, sonra aşağıdaki alıştırmalar. Yeşil seçenek doğru cevaptır.</p>
      <ol className="mb-4 space-y-2">
        {notes.map((note, i) => (
          <li key={i} className="flex gap-3 rounded-xl bg-brand/10 px-3 py-2.5">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-bold text-white">
              {i + 1}
            </span>
            <p className="whitespace-pre-line">{note}</p>
          </li>
        ))}
      </ol>
      <p className="mb-2 text-sm font-semibold text-subtle">Alıştırmalar</p>
      <ol className="max-h-[28rem] space-y-2 overflow-y-auto pr-1">
        {questions.map((q, i) => (
          <QuestionItem key={q.id + i} q={q} n={i + 1} />
        ))}
      </ol>
    </Card>
  );
}
