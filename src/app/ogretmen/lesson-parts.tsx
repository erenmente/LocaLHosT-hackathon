"use client";

/**
 * Kesir dersi (T paketi) ve konu anlatımı (D paketi) için panel parçaları. plan-studio.tsx bunları kullanır;
 * ayrı dosyada tutuldu ki panel tasarımı değişirken kolay birleşsin.
 */
import type { Question } from "@shared/yanki/seed";
import { TOPICS, type Topic } from "@shared/yanki/topics";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { Panel, QuestionItem } from "./plan-studio";

/** Yayın türü: günlük plan (G), kesir dersi (T), konu anlatımı (D) ya da haftalık program (W). */
export type Mode = "plan" | "ders" | "konu" | "hafta";

/** Durum metinlerinde kullanılan adlar. */
export const MODE_NOUN: Record<Mode, { title: string; acc: string }> = {
  plan: { title: "Plan", acc: "planı" },
  ders: { title: "Ders", acc: "dersi" },
  konu: { title: "Konu", acc: "konuyu" },
  hafta: { title: "Program", acc: "programı" },
};

/** Günlük plan ↔ kesir dersi seçimi. */
export function ModeSwitch({ mode, onChange }: { mode: Mode; onChange: (m: Mode) => void }) {
  const options: { value: Mode; label: string; hint: string }[] = [
    { value: "plan", label: "Günlük plan", hint: "Matematik, Türkçe, fen soruları" },
    { value: "ders", label: "Kesir dersi", hint: "Notlar + alıştırma" },
    { value: "konu", label: "Konu anlatımı", hint: "48 konu, yalnızca okuma" },
    { value: "hafta", label: "Haftalık Program", hint: "1–7 gün, tek yayın" },
  ];
  return (
    <div role="tablist" aria-label="Yayın türü" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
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

const SUBJECT_TABS: { key: Topic["subject"]; label: string }[] = [
  { key: "mat", label: "Matematik" },
  { key: "turkce", label: "Türkçe" },
  { key: "fen", label: "Fen Bilimleri" },
];

/** Konu anlatımı seçimi: ders sekmesi + konu listesi. Metinler telefonda hazır, ses yalnızca konu numarasını taşır. */
export function TopicPicker({
  selected,
  onSelect,
  error,
  children,
}: {
  selected: Topic;
  onSelect: (no: number) => void;
  error: string | null;
  children?: React.ReactNode;
}) {
  const [subject, setSubject] = useState<Topic["subject"]>(selected.subject);
  const list = TOPICS.filter((t) => t.subject === subject);
  return (
    <Panel>
      <h2 className="mb-2 flex items-center gap-3 text-xl font-bold text-brand-deep">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand text-base font-bold text-white">
          1
        </span>
        Konuyu seç
      </h2>
      <p className="mb-4 text-subtle">
        Telefon konuyu kendi kütüphanesinden açar; soru sorulmaz, ilerleme değişmez. Ses yalnızca konu numarasını taşır.
      </p>
      <div role="tablist" aria-label="Ders" className="mb-3 flex gap-1 rounded-2xl bg-brand-soft p-1">
        {SUBJECT_TABS.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={subject === key}
            onClick={() => setSubject(key)}
            className={cn(
              "flex flex-1 items-center justify-center gap-2 rounded-xl px-2 py-2 text-sm font-semibold transition",
              subject === key ? "bg-white text-brand-deep shadow-sm" : "text-subtle hover:text-foreground",
            )}
          >
            {label}
            <span className="rounded-full bg-white/70 px-2 text-xs tabular-nums">
              {TOPICS.filter((t) => t.subject === key).length}
            </span>
          </button>
        ))}
      </div>
      <ul className="max-h-[22rem] space-y-1.5 overflow-y-auto pr-1">
        {list.map((t) => (
          <li key={t.no}>
            <button
              type="button"
              onClick={() => onSelect(t.no)}
              aria-pressed={t.no === selected.no}
              className={cn(
                "w-full rounded-2xl border-2 px-4 py-2.5 text-left transition focus-visible:outline-3 focus-visible:outline-sun",
                t.no === selected.no ? "border-brand bg-brand-soft" : "border-line bg-white hover:border-brand/40",
              )}
            >
              <span className="block text-xs font-medium text-subtle">
                {t.skill} · {t.unit}
              </span>
              <span className="block font-semibold leading-snug text-brand-deep">{t.title}</span>
            </button>
          </li>
        ))}
      </ul>
      {children && <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">{children}</div>}
      {error && <p className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-red-800">{error}</p>}
    </Panel>
  );
}

/** Öğrencinin göreceği konu anlatımı. */
export function TopicPreview({ topic }: { topic: Topic }) {
  return (
    <Panel>
      <h2 className="mb-1 text-lg font-bold text-brand-deep">Öğrencinin göreceği konu</h2>
      <p className="mb-4 text-sm text-subtle">
        {topic.skill} · {topic.unit}
      </p>
      <h3 className="mb-3 text-xl font-bold">{topic.title}</h3>
      <div className="space-y-3">
        {topic.paragraphs.map((p, i) => (
          <p key={i} className="rounded-2xl bg-brand-soft px-4 py-3 whitespace-pre-line">
            {p}
          </p>
        ))}
      </div>
    </Panel>
  );
}
