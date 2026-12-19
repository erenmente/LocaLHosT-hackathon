"use client";

/**
 * Kesir dersi (T paketi) için panel parçaları. plan-studio.tsx bunları kullanır;
 * ayrı dosyada tutuldu ki panel tasarımı değişirken kolay birleşsin.
 */
import type { Question } from "@shared/yanki/seed";
import { cn } from "@/lib/cn";
import { Panel, QuestionItem } from "./plan-studio";

/** Yayın türü: günlük plan (G paketi) ya da tek konu kesir dersi (T paketi). */
export type Mode = "plan" | "ders";

/** Günlük plan ↔ kesir dersi seçimi. */
export function ModeSwitch({ mode, onChange }: { mode: Mode; onChange: (m: Mode) => void }) {
  const options: { value: Mode; label: string; hint: string }[] = [
    { value: "plan", label: "Günlük plan", hint: "Matematik, Türkçe, fen soruları" },
    { value: "ders", label: "Kesir dersi", hint: "Konu notları + alıştırma" },
  ];
  return (
    <div role="tablist" aria-label="Yayın türü" className="grid grid-cols-2 gap-3">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={mode === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "rounded-[20px] border-2 px-5 py-3 text-left transition focus-visible:outline-3 focus-visible:outline-sun",
            mode === o.value
              ? "border-brand bg-white text-brand-deep"
              : "border-transparent bg-white/50 text-subtle hover:bg-white hover:text-foreground",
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
    <Panel>
      <h2 className="mb-1 text-lg font-bold text-brand-deep">Öğrencinin göreceği ders</h2>
      <p className="mb-4 text-sm text-subtle">Önce bu notlar, sonra aşağıdaki alıştırmalar. İşaretli seçenek doğru cevaptır.</p>
      <ol className="mb-4 space-y-2">
        {notes.map((note, i) => (
          <li key={i} className="flex gap-3 rounded-2xl bg-brand-soft px-4 py-3">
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
    </Panel>
  );
}
