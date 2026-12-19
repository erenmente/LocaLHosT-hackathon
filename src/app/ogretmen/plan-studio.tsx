"use client";

import { useEffect, useMemo, useState } from "react";
import { encodePacket, encodePacketLong, TEMPLATES, validateParams, type Packet } from "@shared/yanki/protocol";
import { createLessonPacket, LESSONS } from "@shared/yanki/lessons";
import { buildDailyPlan, type Question, type Subject } from "@shared/yanki/seed";
import { Alert, Badge, Button, Card, CardTitle, Input, Label, Select, Textarea } from "@/components/ui";
import { cn } from "@/lib/cn";
import { playPacket } from "./broadcast";
import { LessonPreview, ModeSwitch, type Mode } from "./lesson-parts";

/** Formdaki alanlar. Değerler metin olarak tutulur, böylece kutu geçici olarak boş kalabilir. */
type FormKey = "kanal" | "seq" | "kutuphane" | "sinif" | "gun" | "zorluk" | "mat" | "turkce" | "fen" | "odak" | "tohum";
type Form = Record<FormKey, string>;

/** TEMPLATES.G parametre adı → form alanı. Sıra protocol.ts'ten gelir. */
const PARAM_TO_FIELD: Record<string, FormKey> = {
  kutuphane: "kutuphane",
  sinif: "sinif",
  gun: "gun",
  zorluk: "zorluk",
  matSayisi: "mat",
  turkceSayisi: "turkce",
  fenSayisi: "fen",
  odak: "odak",
  tohum: "tohum",
};

const ZORLUK = [
  { value: 1, label: "Kolay" },
  { value: 2, label: "Orta" },
  { value: 3, label: "Zor" },
];
const ODAK = [
  { value: 0, label: "Yok (karışık)" },
  { value: 1, label: "Toplama" },
  { value: 2, label: "Çıkarma" },
  { value: 3, label: "Çarpma" },
  { value: 4, label: "Bölme" },
];
const SUBJECTS: { key: Subject; label: string }[] = [
  { key: "mat", label: "Matematik" },
  { key: "turkce", label: "Türkçe" },
  { key: "fen", label: "Fen Bilimleri" },
];

const LS_CHANNEL = "yanki.kanal";
const LS_SEQ = "yanki.paketNo";
const LS_LOG = "yanki.sonYayinlar";

type LogEntry = { time: string; packet: string; mode: "ggwave" | "yok" };


type AiResponse =
  | {
      ok: true;
      source: "ai" | "kural";
      params: { sinif: number; zorluk: number; mat: number; turkce: number; fen: number; odak: number };
      aciklama: string;
      warning?: string;
    }
  | { ok: false; error: string };

function dayOfYear(date = new Date()) {
  const start = new Date(date.getFullYear(), 0, 0);
  return Math.floor((date.getTime() - start.getTime()) / 86_400_000);
}

const randomSeed = () => Math.floor(Math.random() * 65536);

const DEFAULT_FORM: Form = {
  kanal: "7",
  seq: "1",
  kutuphane: "1",
  sinif: "4",
  gun: "1",
  zorluk: "2",
  mat: "8",
  turkce: "3",
  fen: "3",
  odak: "0",
  tohum: "0",
};

const toInt = (v: string) => (v.trim() === "" ? NaN : Number(v));

function inRange(v: string, min: number, max: number) {
  const n = toInt(v);
  return Number.isInteger(n) && n >= min && n <= max;
}

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function PlanStudio() {
  const [form, setForm] = useState<Form>(DEFAULT_FORM);
  const [ready, setReady] = useState(false);
  const [log, setLog] = useState<LogEntry[]>([]);

  // Yapay zekâ kutusu
  const [askText, setAskText] = useState("");
  const [asking, setAsking] = useState(false);
  const [aiResult, setAiResult] = useState<Extract<AiResponse, { ok: true }> | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  // Yayın
  const [publishing, setPublishing] = useState(false);
  const [published, setPublished] = useState<LogEntry | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);
  // Paket biçimi: kısa (12 karakter, varsayılan) ya da eski uzun Y1 (34 karakter). Öğrenci uygulaması ikisini de açar.
  const [longFormat, setLongFormat] = useState(false);

  // Kesir dersi (T paketi): konu notları + o konunun alıştırmaları
  const [mode, setMode] = useState<Mode>("plan");
  const [lessonNo, setLessonNo] = useState<number>(LESSONS[0]?.no ?? 12);
  const [lessonCount, setLessonCount] = useState("5");
  const lesson = LESSONS.find((l) => l.no === lessonNo) ?? LESSONS[0];

  // Tarayıcıya özgü değerler (bugünün günü, rastgele tohum, kayıtlı kanal/paket no) yalnızca istemcide
  useEffect(() => {
    let savedLog: LogEntry[] = [];
    try {
      savedLog = JSON.parse(localStorage.getItem(LS_LOG) ?? "[]");
    } catch {
      savedLog = [];
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage yalnızca ilk yüklemede okunur
    setForm((f) => ({
      ...f,
      kanal: localStorage.getItem(LS_CHANNEL) ?? f.kanal,
      seq: localStorage.getItem(LS_SEQ) ?? f.seq,
      gun: String(dayOfYear()),
      tohum: String(randomSeed()),
    }));
    setLog(Array.isArray(savedLog) ? savedLog : []);
    setReady(true);
  }, []);

  function setField(key: FormKey, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
    if (key === "kanal") localStorage.setItem(LS_CHANNEL, value);
    if (key === "seq") localStorage.setItem(LS_SEQ, value);
  }

  // Paket parametreleri, protocol.ts'teki sırayla
  const params = useMemo(() => TEMPLATES.G.params.map((p) => toInt(form[PARAM_TO_FIELD[p.name]])), [form]);

  const error = useMemo(() => {
    if (!inRange(form.kanal, 0, 255)) return "Kanal 0–255 arasında olmalı.";
    if (!inRange(form.seq, 0, 255)) return "Paket no 0–255 arasında olmalı.";
    if (mode === "ders") {
      if (!inRange(lessonCount, 1, 20)) return "Alıştırma sayısı 1–20 arasında olmalı.";
      if (!inRange(form.tohum, 0, 65535)) return "Soru tohumu 0–65535 arasında olmalı.";
      return null;
    }
    if (!inRange(form.mat, 0, 20)) return "Matematik soru sayısı 0–20 arasında olmalı.";
    if (!inRange(form.turkce, 0, 20)) return "Türkçe soru sayısı 0–20 arasında olmalı.";
    if (!inRange(form.fen, 0, 20)) return "Fen soru sayısı 0–20 arasında olmalı.";
    if (!inRange(form.gun, 1, 366)) return "Gün no 1–366 arasında olmalı.";
    if (!inRange(form.tohum, 0, 65535)) return "Soru tohumu 0–65535 arasında olmalı.";
    return validateParams("G", params);
  }, [form, params, mode, lessonCount]);

  const packet: Packet | null = useMemo(() => {
    if (error) return null;
    const channel = toInt(form.kanal);
    const seq = toInt(form.seq);
    if (mode === "plan") return { channel, seq, template: "G", params };
    try {
      return createLessonPacket({
        channel,
        seq,
        lessonNo: lesson.no,
        questionCount: toInt(lessonCount),
        seed: toInt(form.tohum),
      });
    } catch {
      return null;
    }
  }, [error, form.kanal, form.seq, form.tohum, params, mode, lesson, lessonCount]);
  const packetText = useMemo(
    () => (packet ? (longFormat ? encodePacketLong(packet) : encodePacket(packet)) : ""),
    [packet, longFormat],
  );
  const questions = useMemo(() => (packet ? buildDailyPlan(packet, {}) : []), [packet]);

  async function askAi() {
    if (!askText.trim()) return;
    setAsking(true);
    setAiError(null);
    setAiResult(null);
    try {
      const res = await fetch("/api/yanki/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: askText }),
      });
      const data = (await res.json().catch(() => null)) as AiResponse | null;
      if (!data) throw new Error(`Sunucu yanıtı okunamadı (${res.status}).`);
      if (!data.ok) throw new Error(data.error);
      const p = data.params;
      setForm((f) => ({
        ...f,
        sinif: String(p.sinif),
        zorluk: String(p.zorluk),
        mat: String(p.mat),
        turkce: String(p.turkce),
        fen: String(p.fen),
        odak: String(p.odak),
      }));
      setAiResult(data);
    } catch (e) {
      setAiError(
        e instanceof TypeError
          ? "Sunucuya ulaşılamadı. Formu elle doldurabilirsiniz."
          : `${e instanceof Error ? e.message : "Bilinmeyen hata"}. Formu elle doldurabilirsiniz.`,
      );
    } finally {
      setAsking(false);
    }
  }

  async function publish() {
    if (!packet || !packetText) return;
    setPublishing(true);
    try {
      const mode = await playPacket(packetText, 3);
      const entry: LogEntry = { time: new Date().toISOString(), packet: packetText, mode };
      setPublished(entry);
      setLog((old) => {
        const next = [entry, ...old].slice(0, 10);
        localStorage.setItem(LS_LOG, JSON.stringify(next));
        return next;
      });
      // Bir sonraki yayın için paket no artar (255'ten sonra 0)
      setField("seq", String((packet.seq + 1) % 256));
    } finally {
      setPublishing(false);
    }
  }

  async function copy(text: string) {
    if (await copyText(text)) {
      setCopied(text);
      setTimeout(() => setCopied((c) => (c === text ? null : c)), 1500);
    }
  }

  // Önizlemede açık olan ders sekmesi; boş ders seçiliyse ilk dolu derse geç
  const [tab, setTab] = useState<Subject>("mat");
  const counts = Object.fromEntries(
    SUBJECTS.map(({ key }) => [key, questions.filter((q) => q.subject === key).length]),
  ) as Record<Subject, number>;
  const activeTab = counts[tab] > 0 ? tab : (SUBJECTS.find(({ key }) => counts[key] > 0)?.key ?? tab);
  const zorlukLabel = ZORLUK.find((z) => String(z.value) === form.zorluk)?.label;
  const odakLabel = ODAK.find((o) => String(o.value) === form.odak)?.label;

  const numberField = (key: FormKey, label: string, min: number, max: number) => (
    <div>
      <Label htmlFor={`f-${key}`}>{label}</Label>
      <Input
        id={`f-${key}`}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={form[key]}
        onChange={(e) => setField(key, e.target.value)}
        aria-invalid={!inRange(form[key], min, max)}
        className={cn("tabular-nums", !inRange(form[key], min, max) && "border-red-400 bg-red-50")}
      />
    </div>
  );

  /** Ders başına soru sayısı: büyük −/+ düğmeli sayaç (projeksiyonda da kolay okunur). */
  const countField = (key: "mat" | "turkce" | "fen", label: string, dot: string) => {
    const n = toInt(form[key]);
    const valid = inRange(form[key], 0, 20);
    const step = (d: number) => setField(key, String(Math.min(20, Math.max(0, (Number.isFinite(n) ? n : 0) + d))));
    return (
      <div className={cn("rounded-2xl border bg-white p-3", valid ? "border-line" : "border-red-400 bg-red-50")}>
        <label htmlFor={`f-${key}`} className="mb-2 flex items-center gap-2 text-sm font-medium">
          <span className={cn("size-2.5 rounded-full", dot)} aria-hidden />
          {label}
        </label>
        <div className="flex items-center gap-2">
          <StepButton onClick={() => step(-1)} disabled={valid && n <= 0} label={`${label} sorusunu azalt`}>
            −
          </StepButton>
          <input
            id={`f-${key}`}
            type="number"
            inputMode="numeric"
            min={0}
            max={20}
            value={form[key]}
            onChange={(e) => setField(key, e.target.value)}
            aria-invalid={!valid}
            className="h-11 w-full min-w-0 [appearance:textfield] rounded-xl bg-transparent text-center [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none text-2xl font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-brand/30"
          />
          <StepButton onClick={() => step(1)} disabled={valid && n >= 20} label={`${label} sorusunu artır`}>
            +
          </StepButton>
        </div>
      </div>
    );
  };

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <div className="space-y-6">
        <ModeSwitch mode={mode} onChange={setMode} />

        {mode === "ders" && (
          <Card className="p-6">
            <StepTitle n={1}>Dersi seç</StepTitle>
            <p className="mb-4 text-subtle">
              Telefon önce konu notlarını gösterir, öğrenci okuyunca o konunun alıştırmalarına geçer. Notlar ve sorular
              telefonda hazır; ses yalnızca hangi dersin açılacağını taşır.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {LESSONS.map((l) => (
                <button
                  key={l.no}
                  type="button"
                  onClick={() => setLessonNo(l.no)}
                  aria-pressed={l.no === lesson.no}
                  className={cn(
                    "rounded-2xl border-2 p-4 text-left transition",
                    l.no === lesson.no ? "border-brand bg-brand/10" : "border-line bg-white hover:border-brand/40",
                  )}
                >
                  <span className="block text-sm font-medium text-subtle">{l.skill}</span>
                  <span className="mt-1 block text-lg font-semibold leading-snug">{l.title}</span>
                </button>
              ))}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div>
                <Label htmlFor="f-ders-soru">Alıştırma sayısı</Label>
                <Input
                  id="f-ders-soru"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={20}
                  value={lessonCount}
                  onChange={(e) => setLessonCount(e.target.value)}
                  aria-invalid={!inRange(lessonCount, 1, 20)}
                  className={cn("tabular-nums", !inRange(lessonCount, 1, 20) && "border-red-400 bg-red-50")}
                />
              </div>
              {numberField("kanal", "Kanal (sınıf no)", 0, 255)}
              <div className="col-span-2 sm:col-span-1">
                <Label htmlFor="f-ders-tohum">Soru tohumu</Label>
                <div className="flex gap-2">
                  <Input
                    id="f-ders-tohum"
                    type="number"
                    min={0}
                    max={65535}
                    value={form.tohum}
                    onChange={(e) => setField("tohum", e.target.value)}
                    className="min-w-0 tabular-nums"
                  />
                  <Button
                    variant="secondary"
                    onClick={() => setField("tohum", String(randomSeed()))}
                    aria-label="Tohumu yenile"
                    className="shrink-0 px-3 text-lg"
                  >
                    ↻
                  </Button>
                </div>
              </div>
            </div>
            {error && ready && (
              <Alert tone="danger" className="mt-4 text-base">
                <span className="font-semibold">Ders geçersiz:</span> {error}
              </Alert>
            )}
          </Card>
        )}

        {mode === "plan" && (
        <>
        {/* 1. Yapay zekâya sor */}
        <Card className="p-6">
          <StepTitle n={1} hint="İsteğe bağlı">
            Yapay zekâya sor
          </StepTitle>
          <p className="mb-4 text-subtle">
            Bugünkü ihtiyacı bir cümleyle yazın. Bu bilgisayardaki yerel model yalnızca planın sayılarını önerir;
            soruları yazmaz.
          </p>
          <Textarea
            value={askText}
            onChange={(e) => setAskText(e.target.value)}
            placeholder="ör. Çocuklar çıkarmada zorlanıyor, bugün kolay olsun, Türkçe de az olsun."
            className="text-base"
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) askAi();
            }}
          />
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Button onClick={askAi} loading={asking} disabled={!askText.trim()}>
              {asking ? "Yerel model düşünüyor…" : "Planı öner"}
            </Button>
            {!asking && !aiResult && <span className="text-sm text-subtle">Ctrl + Enter ile de gönderebilirsiniz</span>}
            {aiResult && (
              <Badge tone={aiResult.source === "ai" ? "brand" : "neutral"}>
                {aiResult.source === "ai" ? "Yapay zekâ önerisi" : "Kural tabanlı tahmin"}
              </Badge>
            )}
          </div>
          {asking && (
            <p className="mt-3 text-sm text-subtle">
              İnternet kullanılmıyor; model bu bilgisayarda çalışıyor. Birkaç saniye sürebilir.
            </p>
          )}
          {aiResult && (
            <div className="mt-4 space-y-2">
              <Alert tone="success" className="text-base">
                <span className="font-semibold">Öneri:</span> {aiResult.aciklama}
                <span className="mt-1 block text-sm opacity-80">Form dolduruldu, dilediğiniz gibi değiştirebilirsiniz.</span>
              </Alert>
              {aiResult.warning && <Alert tone="warning">{aiResult.warning}</Alert>}
            </div>
          )}
          {aiError && (
            <Alert tone="danger" className="mt-4 text-base">
              {aiError}
            </Alert>
          )}
        </Card>

        {/* 2. Plan formu */}
        <Card className="p-6">
          <StepTitle n={2}>Planı kontrol et</StepTitle>
          <p className="mb-4 text-subtle">Yapay zekâ önerisini düzeltebilir ya da planı baştan elle kurabilirsiniz.</p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {countField("mat", "Matematik", "bg-blue-700")}
            {countField("turkce", "Türkçe", "bg-rose-700")}
            {countField("fen", "Fen Bilimleri", "bg-green-700")}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div>
              <Label htmlFor="f-sinif">Sınıf</Label>
              <Select id="f-sinif" value={form.sinif} onChange={(e) => setField("sinif", e.target.value)}>
                {Array.from({ length: 8 }, (_, i) => i + 1).map((n) => (
                  <option key={n} value={n}>
                    {n}. sınıf{n !== 4 ? " (içerik yok)" : ""}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="f-zorluk">Zorluk</Label>
              <Select id="f-zorluk" value={form.zorluk} onChange={(e) => setField("zorluk", e.target.value)}>
                {ZORLUK.map((z) => (
                  <option key={z.value} value={z.value}>
                    {z.label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <Label htmlFor="f-odak">Matematikte odak</Label>
              <Select id="f-odak" value={form.odak} onChange={(e) => setField("odak", e.target.value)}>
                {ODAK.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="mt-5 border-t border-line pt-4">
            <p className="mb-3 text-sm font-semibold text-subtle">Yayın ayarları</p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {numberField("kanal", "Kanal (sınıf no)", 0, 255)}
              {numberField("gun", "Gün no", 1, 366)}
              <div className="col-span-2 sm:col-span-1">
                <Label htmlFor="f-tohum">Soru tohumu</Label>
                <div className="flex gap-2">
                  <Input
                    id="f-tohum"
                    type="number"
                    min={0}
                    max={65535}
                    value={form.tohum}
                    onChange={(e) => setField("tohum", e.target.value)}
                    aria-invalid={!inRange(form.tohum, 0, 65535)}
                    className={cn("min-w-0 tabular-nums", !inRange(form.tohum, 0, 65535) && "border-red-400 bg-red-50")}
                  />
                  <Button
                    variant="secondary"
                    onClick={() => setField("tohum", String(randomSeed()))}
                    title="Yeni tohum: aynı ayarlarla farklı sorular"
                    aria-label="Tohumu yenile"
                    className="shrink-0 px-3 text-lg"
                  >
                    ↻
                  </Button>
                </div>
              </div>
            </div>
            <p className="mt-2 text-xs text-subtle">Aynı tohum ve ayarlar, her telefonda aynı soruları üretir.</p>

            <button
              type="button"
              onClick={() => setShowAdvanced((s) => !s)}
              aria-expanded={showAdvanced}
              className="mt-3 text-sm font-medium text-subtle underline-offset-2 hover:text-foreground hover:underline"
            >
              {showAdvanced ? "▾ Gelişmiş ayarları gizle" : "▸ Gelişmiş ayarlar"}
            </button>
            {showAdvanced && (
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {numberField("seq", "Paket no", 0, 255)}
                {numberField("kutuphane", "Kütüphane sürümü", 1, 9)}
                <label className="col-span-2 flex cursor-pointer items-center gap-2 self-end pb-3 text-sm sm:col-span-1">
                  <input
                    type="checkbox"
                    checked={longFormat}
                    onChange={(e) => setLongFormat(e.target.checked)}
                    className="size-4 accent-brand"
                  />
                  Eski uzun paket biçimi
                </label>
              </div>
            )}
          </div>

          {error && ready && (
            <Alert tone="danger" className="mt-4 text-base">
              <span className="font-semibold">Plan geçersiz:</span> {error}
            </Alert>
          )}
        </Card>
        </>
        )}

        <Card className="p-6">
          <CardTitle>Son yayınlar</CardTitle>
          {log.length === 0 ? (
            <p className="text-subtle">Henüz yayın yapılmadı. Yayınlanan paketler burada saklanır.</p>
          ) : (
            <ul className="divide-y divide-line">
              {log.map((entry) => (
                <li key={entry.time} className="flex items-center gap-3 py-2.5">
                  <span className="w-12 shrink-0 text-sm text-subtle tabular-nums">
                    {new Date(entry.time).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-mono">{entry.packet}</span>
                  <Badge tone={entry.mode === "ggwave" ? "success" : "warning"}>
                    {entry.mode === "ggwave" ? "Ses ile" : "Elle"}
                  </Badge>
                  <Button variant="ghost" size="sm" onClick={() => copy(entry.packet)}>
                    {copied === entry.packet ? "✓ Kopyalandı" : "Kopyala"}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="space-y-6 lg:sticky lg:top-20">
        {/* 3. Önizle ve yayınla */}
        <Card className="border-2 border-brand/50 p-6 shadow-md">
          <StepTitle n={mode === "ders" ? 2 : 3}>Yayınla</StepTitle>

          {packet && mode === "ders" && (
            <div className="mb-4 flex flex-wrap gap-2">
              <SummaryChip>Kesir dersi</SummaryChip>
              <SummaryChip>{lesson.notes.length} not + {questions.length} alıştırma</SummaryChip>
              <SummaryChip>Kanal {packet.channel}</SummaryChip>
            </div>
          )}
          {packet && mode === "plan" && (
            <div className="mb-4 flex flex-wrap gap-2">
              <SummaryChip>{questions.length} soru</SummaryChip>
              <SummaryChip>{form.sinif}. sınıf</SummaryChip>
              {zorlukLabel && <SummaryChip>{zorlukLabel}</SummaryChip>}
              {form.odak !== "0" && odakLabel && <SummaryChip>Odak: {odakLabel}</SummaryChip>}
              <SummaryChip>Kanal {packet.channel}</SummaryChip>
            </div>
          )}

          <div className="rounded-2xl bg-foreground p-5 text-white">
            <div className="mb-3 flex items-center justify-between text-sm text-white/60">
              <span>{published && !publishing ? "Sıradaki paket" : "Ses paketi"}</span>
              {packetText && (
                <span className="tabular-nums">
                  {new TextEncoder().encode(packetText).length} bayt · Paket no {packet?.seq}
                </span>
              )}
            </div>
            {!ready ? (
              <p className="text-xl text-white/60">Hazırlanıyor…</p>
            ) : packetText ? (
              <PacketChars text={packetText} />
            ) : (
              <p className="text-xl text-amber-300">{mode === "ders" ? "Ders" : "Plan"} geçersiz. Soldaki formu düzeltin.</p>
            )}
            {publishing && <SoundWave />}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button size="lg" onClick={publish} loading={publishing} disabled={!packet || !ready} className="flex-1 sm:flex-none">
              {publishing ? "Ses çalınıyor…" : "🔊 Sesle yayınla"}
            </Button>
            <Button variant="secondary" size="lg" onClick={() => copy(packetText)} disabled={!packetText || publishing}>
              {copied === packetText && packetText ? "✓ Kopyalandı" : "Kopyala"}
            </Button>
          </div>
          <p className="mt-2 text-sm text-subtle">
            {publishing
              ? "Paket 3 kez çalınacak. Telefonlar hoparlörü duyabilecek yakınlıkta olsun."
              : "Paket hoparlörden 3 kez çalınır; kayıt veya radyo ile de iletilebilir."}
          </p>

          {published && !publishing && (
            <div className="mt-4">
              {published.mode === "ggwave" ? (
                <Alert tone="success" className="text-base">
                  <span className="font-semibold">✓ Yayın tamamlandı.</span> Paket{" "}
                  <span className="font-mono">{published.packet}</span> 3 kez çalındı. Dinleyen telefonlar{" "}
                  {mode === "ders" ? "dersi" : "planı"} açmış olmalı.
                </Alert>
              ) : (
                <div className="rounded-2xl border-2 border-amber-300 bg-amber-50 p-4">
                  <p className="font-medium text-amber-900">
                    Ses çalınamadı. Paketi öğrenci uygulamasında “Paketi elle gir” kutusuna yazın:
                  </p>
                  <p className="my-3 font-mono text-3xl font-bold break-all text-foreground sm:text-4xl">
                    {published.packet}
                  </p>
                  <Button variant="secondary" size="sm" onClick={() => copy(published.packet)}>
                    {copied === published.packet ? "✓ Kopyalandı" : "Paketi kopyala"}
                  </Button>
                </div>
              )}
            </div>
          )}
        </Card>

        {mode === "ders" && <LessonPreview notes={lesson.notes} questions={questions} />}

        {mode === "plan" && (
        <Card className="p-6">
          <CardTitle className="mb-1">Öğrencinin göreceği sorular</CardTitle>
          <p className="mb-4 text-sm text-subtle">
            Telefon aynı soruları kendisi üretir. Yeşil seçenek doğru cevaptır.
          </p>
          {questions.length === 0 ? (
            <p className="rounded-xl border border-dashed border-line p-6 text-center text-subtle">
              Geçerli bir plan girildiğinde sorular burada görünür.
            </p>
          ) : (
            <>
              <div role="tablist" className="mb-3 flex gap-1 rounded-xl bg-muted p-1">
                {SUBJECTS.map(({ key, label }) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === key}
                    disabled={counts[key] === 0}
                    onClick={() => setTab(key)}
                    className={cn(
                      "flex flex-1 items-center justify-center gap-2 rounded-lg px-2 py-2 text-sm font-medium transition",
                      activeTab === key ? "bg-white shadow-sm" : "text-subtle hover:text-foreground",
                      "disabled:cursor-not-allowed disabled:opacity-40",
                    )}
                  >
                    {label}
                    <span className="rounded-full bg-muted px-2 text-xs tabular-nums">{counts[key]}</span>
                  </button>
                ))}
              </div>
              <ol className="max-h-[28rem] space-y-2 overflow-y-auto pr-1">
                {questions
                  .filter((q) => q.subject === activeTab)
                  .map((q, i) => (
                    <QuestionItem key={q.id + i} q={q} n={i + 1} />
                  ))}
              </ol>
            </>
          )}
        </Card>
        )}
      </div>
    </div>
  );
}

function StepTitle({ n, hint, children }: { n: number; hint?: string; children: React.ReactNode }) {
  return (
    <h2 className="mb-2 flex items-center gap-3 text-xl font-bold">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand text-base font-bold text-white">
        {n}
      </span>
      {children}
      {hint && <span className="text-sm font-normal text-subtle">({hint})</span>}
    </h2>
  );
}

function StepButton({
  onClick,
  disabled,
  label,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-line bg-muted text-xl font-bold transition hover:bg-line disabled:opacity-40"
    >
      {children}
    </button>
  );
}

function SummaryChip({ children }: { children: React.ReactNode }) {
  return <span className="rounded-full bg-brand/10 px-3 py-1 text-sm font-medium text-brand-dark">{children}</span>;
}

/** Paketi karakter kutularına böler: projeksiyonda ve elle yazarken okunur. */
function PacketChars({ text }: { text: string }) {
  if (text.length > 16) return <p className="font-mono text-xl break-all sm:text-2xl">{text}</p>;
  return (
    <div
      className="grid gap-1 sm:gap-1.5"
      style={{ gridTemplateColumns: `repeat(${text.length}, minmax(0, 1fr))` }}
      aria-label={`Paket: ${text}`}
    >
      {Array.from(text).map((c, i) => (
        <span
          key={i}
          className="flex h-12 items-center justify-center rounded-lg bg-white/10 font-mono text-2xl font-semibold sm:h-14 sm:text-3xl"
        >
          {c}
        </span>
      ))}
    </div>
  );
}

/** Yayın sırasında oynayan ses dalgası çubukları. */
function SoundWave() {
  return (
    <div className="mt-4 flex h-8 items-end gap-1" aria-hidden>
      {Array.from({ length: 24 }, (_, i) => (
        <span
          key={i}
          className="yanki-wave w-1.5 flex-1 rounded-full bg-brand"
          style={{ animationDelay: `${(i % 8) * 0.09}s` }}
        />
      ))}
    </div>
  );
}

export function QuestionItem({ q, n }: { q: Question; n: number }) {
  return (
    <li className="rounded-xl bg-muted px-3 py-2.5">
      <div className="flex gap-2">
        <span className="shrink-0 font-semibold text-subtle tabular-nums">{n}.</span>
        <div className="min-w-0 flex-1">
          <p className="whitespace-pre-line">{q.text}</p>
          {q.choices && q.choices.length > 0 ? (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {q.choices.map((c) => (
                <span
                  key={c}
                  className={cn(
                    "rounded-lg border px-2 py-0.5 text-sm",
                    c === q.answer ? "border-green-500 bg-green-100 font-semibold text-green-800" : "border-line bg-white",
                  )}
                >
                  {c === q.answer && "✓ "}
                  {c}
                </span>
              ))}
            </div>
          ) : (
            <p className="mt-1 text-sm text-green-800">
              Cevap: <span className="font-semibold">{q.answer}</span>
            </p>
          )}
        </div>
      </div>
    </li>
  );
}
