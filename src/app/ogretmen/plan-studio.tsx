"use client";

import { useEffect, useMemo, useState } from "react";
import { encodePacket, encodePacketLong, TEMPLATES, validateParams, type Packet } from "@shared/yanki/protocol";
import { createLessonPacket, LESSONS } from "@shared/yanki/lessons";
import { buildDailyPlan, type Question, type Subject } from "@shared/yanki/seed";
import { Alert, Badge, Button, Input, Label, Select, Textarea } from "@/components/ui";
import { cn } from "@/lib/cn";
import { downloadPacketWav, playPacket } from "./broadcast";
import { LessonPreview, ModeSwitch, TopicPicker, TopicPreview, MODE_NOUN, type Mode } from "./lesson-parts";
import { createTopicPacket, findTopic, TOPICS } from "@shared/yanki/topics";
import { WeeklyStudio } from "./weekly-studio";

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
  // Son yayınlanan plan: aynı plan yeniden yayınlanırsa paket aynı kalır (geç kalan telefonlar için),
  // plan değişirse paket no bir artar. Böylece ekrandaki paket her zaman gönderilecek paketin kendisidir.
  const [lastSent, setLastSent] = useState<{ seq: number; plan: string } | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);
  // Paket biçimi: kısa (12 karakter, varsayılan) ya da eski uzun Y1 (34 karakter). Öğrenci uygulaması ikisini de açar.
  const [longFormat, setLongFormat] = useState(false);

  // Kesir dersi (T paketi): konu notları + o konunun alıştırmaları
  const [mode, setMode] = useState<Mode>("plan");
  const [lessonNo, setLessonNo] = useState<number>(LESSONS[0]?.no ?? 12);
  const [lessonCount, setLessonCount] = useState("5");
  const lesson = LESSONS.find((l) => l.no === lessonNo) ?? LESSONS[0];
  // Konu anlatımı (D paketi): yalnızca okuma metni, soru yok
  const [topicNo, setTopicNo] = useState<number>(TOPICS[0]?.no ?? 1);
  const topic = findTopic(topicNo) ?? TOPICS[0];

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
    if (mode === "konu") return topic ? null : "Konu seçin.";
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
  }, [form, params, mode, lessonCount, topic]);

  const planKey = JSON.stringify(
    mode === "plan"
      ? [mode, form.kanal, params, longFormat]
      : mode === "konu"
        ? [mode, form.kanal, topic?.no, longFormat]
        : [mode, form.kanal, lesson.no, lessonCount, form.tohum, longFormat],
  );
  const packet: Packet | null = useMemo(() => {
    if (error) return null;
    const channel = toInt(form.kanal);
    const formSeq = toInt(form.seq);
    const changed = lastSent !== null && lastSent.seq === formSeq && lastSent.plan !== planKey;
    const seq = changed ? (formSeq + 1) % 256 : formSeq;
    if (mode === "plan") return { channel, seq, template: "G", params };
    try {
      if (mode === "konu") return createTopicPacket(channel, seq, topic.no);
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
  }, [error, form.kanal, form.seq, form.tohum, params, lastSent, planKey, mode, lesson, lessonCount, topic]);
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
      // Gönderilen paket no kaydedilir; plan değişince bir sonraki no kullanılır (255'ten sonra 0)
      setField("seq", String(packet.seq));
      setLastSent({ seq: packet.seq, plan: planKey });
    } finally {
      setPublishing(false);
    }
  }

  // Ses dosyası (.wav) indirme: radyo, anons ya da mesajla paylaşmak için
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  async function downloadWav() {
    if (!packet || !packetText) return;
    setSaving(true);
    setSaveError(false);
    const ok = await downloadPacketWav(packetText, `yanki-kanal${packet.channel}-paket${packet.seq}-${mode}.wav`);
    setSaveError(!ok);
    setSaving(false);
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
  // Ekrandaki paket az önce yayınlanan paketle aynı mı?
  const isSent = !!published && published.packet === packetText;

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
        className={cn(FIELD, "tabular-nums", !inRange(form[key], min, max) && "border-red-500 bg-red-50")}
      />
    </div>
  );

  /** Ders başına soru sayısı: dersin renginde, büyük −/+ düğmeli sayaç. */
  const countField = (key: Subject, label: string) => {
    const tone = SUBJECT_TONE[key];
    const n = toInt(form[key]);
    const valid = inRange(form[key], 0, 20);
    const step = (d: number) => setField(key, String(Math.min(20, Math.max(0, (Number.isFinite(n) ? n : 0) + d))));
    return (
      <div className={cn("@container rounded-2xl border-2 p-3", valid ? tone.box : "border-red-500 bg-red-50")}>
        <label htmlFor={`f-${key}`} className={cn("mb-2 block text-sm font-semibold", tone.text)}>
          {label}
        </label>
        {/* Dar kutuda (orta boy ekranlar) sayı üstte, düğmeler altta; genişte − sayı + yan yana */}
        <div className="grid grid-cols-2 gap-2 @[11rem]:flex @[11rem]:items-center">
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
            className="order-first col-span-2 h-12 w-full min-w-0 @[11rem]:order-none [appearance:textfield] rounded-xl bg-transparent text-center text-3xl font-bold tabular-nums focus:outline-3 focus:outline-sun [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
          />
          <StepButton onClick={() => step(1)} disabled={valid && n >= 20} label={`${label} sorusunu artır`}>
            +
          </StepButton>
        </div>
      </div>
    );
  };

  // Haftalık program kendi ekranında (W paketi); diğer yayın türlerinin durumu korunur
  if (mode === "hafta")
    return (
      <div className="space-y-6">
        <ModeSwitch mode={mode} onChange={setMode} />
        <WeeklyStudio />
      </div>
    );

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <div className="space-y-6">
        <ModeSwitch mode={mode} onChange={setMode} />

        {mode === "konu" && (
          <TopicPicker selected={topic} onSelect={setTopicNo} error={ready ? error : null}>
            {numberField("kanal", "Kanal (sınıf no)", 0, 255)}
          </TopicPicker>
        )}

        {mode === "ders" && (
          <Panel>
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
                    "rounded-2xl border-2 p-4 text-left transition focus-visible:outline-3 focus-visible:outline-sun",
                    l.no === lesson.no ? "border-brand bg-brand-soft" : "border-line bg-white hover:border-brand/40",
                  )}
                >
                  <span className="block text-sm font-medium text-subtle">{l.skill}</span>
                  <span className="mt-1 block text-lg font-semibold leading-snug text-brand-deep">{l.title}</span>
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
                  className={cn(FIELD, "tabular-nums", !inRange(lessonCount, 1, 20) && "border-red-500 bg-red-50")}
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
                    aria-invalid={!inRange(form.tohum, 0, 65535)}
                    className={cn(FIELD, "min-w-0 tabular-nums", !inRange(form.tohum, 0, 65535) && "border-red-500 bg-red-50")}
                  />
                  <Button
                    variant="secondary"
                    onClick={() => setField("tohum", String(randomSeed()))}
                    title="Aynı dersle farklı alıştırmalar"
                    aria-label="Yeni tohum"
                    className={cn(SECONDARY, "shrink-0 px-3 text-lg")}
                  >
                    ↻
                  </Button>
                </div>
              </div>
            </div>
            {error && ready && (
              <Alert tone="danger" className="mt-4 text-base">
                {error}
              </Alert>
            )}
          </Panel>
        )}

        {mode === "plan" && (
          <>
        {/* 1. Yapay zekâya sor */}
        <Panel>
          <StepTitle n={1} hint="isteğe bağlı">
            Yapay zekâya sor
          </StepTitle>
          <p className="mb-4 text-subtle">
            Sınıfın bugünkü durumunu bir cümleyle yazın. Bu bilgisayardaki model planın sayılarını önerir, soruları
            yazmaz.
          </p>
          <Textarea
            value={askText}
            onChange={(e) => setAskText(e.target.value)}
            placeholder="ör. Çocuklar çıkarmada zorlanıyor, bugün kolay olsun, Türkçe de az olsun."
            className={cn(FIELD, "min-h-24 text-base")}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) askAi();
            }}
          />
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button onClick={askAi} loading={asking} disabled={!askText.trim()} className={PRIMARY}>
              {asking ? "Model düşünüyor…" : "Plan öner"}
            </Button>
            {!asking && !aiResult && <span className="text-sm text-subtle">ya da Ctrl + Enter</span>}
            {asking && <span className="text-sm text-subtle">İnternet kullanılmıyor, birkaç saniye sürebilir.</span>}
          </div>
          {aiResult && (
            <div className="mt-4 space-y-2">
              <div className="rounded-2xl border-2 border-brand/30 bg-brand-soft/60 px-4 py-3">
                <p className="text-sm font-semibold text-brand-deep">
                  {aiResult.source === "ai" ? "Modelin önerisi" : "Kurala göre tahmin (model yanıt vermedi)"}
                </p>
                <p className="mt-1 text-base">{aiResult.aciklama}</p>
                <p className="mt-1 text-sm text-subtle">Sayılar aşağıdaki forma yazıldı, değiştirebilirsiniz.</p>
              </div>
              {aiResult.warning && <Alert tone="warning">{aiResult.warning}</Alert>}
            </div>
          )}
          {aiError && (
            <Alert tone="danger" className="mt-4 text-base">
              {aiError}
            </Alert>
          )}
        </Panel>

        {/* 2. Plan formu */}
        <Panel>
          <StepTitle n={2}>Planı kontrol et</StepTitle>
          <p className="mb-4 text-subtle">Önerideki sayıları düzeltin ya da planı baştan kendiniz kurun.</p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {SUBJECTS.map(({ key, label }) => (
              <div key={key}>{countField(key, label)}</div>
            ))}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div>
              <Label htmlFor="f-sinif">Sınıf</Label>
              <Select id="f-sinif" value={form.sinif} onChange={(e) => setField("sinif", e.target.value)} className={FIELD}>
                {Array.from({ length: 8 }, (_, i) => i + 1).map((n) => (
                  <option key={n} value={n}>
                    {n}. sınıf{n !== 4 ? " (içerik yok)" : ""}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="f-zorluk">Zorluk</Label>
              <Select id="f-zorluk" value={form.zorluk} onChange={(e) => setField("zorluk", e.target.value)} className={FIELD}>
                {ZORLUK.map((z) => (
                  <option key={z.value} value={z.value}>
                    {z.label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <Label htmlFor="f-odak">Matematikte odak</Label>
              <Select id="f-odak" value={form.odak} onChange={(e) => setField("odak", e.target.value)} className={FIELD}>
                {ODAK.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <details className="group mt-5 rounded-2xl bg-muted px-4 py-3" open={showAdvanced} onToggle={(e) => setShowAdvanced(e.currentTarget.open)}>
            <summary className="cursor-pointer list-none font-semibold text-brand-deep focus-visible:outline-3 focus-visible:outline-sun">
              <span className="inline-block transition group-open:rotate-90" aria-hidden>
                ▸
              </span>{" "}
              Yayın ayarları
              <span className="ml-2 font-normal text-subtle">
                kanal {form.kanal}, gün {form.gun}
              </span>
            </summary>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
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
                    className={cn(FIELD, "min-w-0 tabular-nums", !inRange(form.tohum, 0, 65535) && "border-red-500 bg-red-50")}
                  />
                  <Button
                    variant="secondary"
                    onClick={() => setField("tohum", String(randomSeed()))}
                    title="Aynı ayarlarla farklı sorular"
                    aria-label="Yeni tohum"
                    className={cn(SECONDARY, "shrink-0 px-3 text-lg")}
                  >
                    ↻
                  </Button>
                </div>
              </div>
              {numberField("seq", "Paket no", 0, 255)}
              {/* Öğrenci uygulaması yalnızca 1. sürüm kütüphaneyi tanır; sahnede yanlışlıkla değişmesin diye kilitli */}
              <div>
                <Label htmlFor="f-kutuphane">Kütüphane sürümü</Label>
                <Input
                  id="f-kutuphane"
                  value={form.kutuphane}
                  readOnly
                  disabled
                  title="Telefondaki uygulama yalnızca 1. sürümü tanır"
                  className={cn(FIELD, "tabular-nums")}
                />
              </div>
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
            <p className="mt-2 text-sm text-subtle">
              Sorular telefonda öğrencinin seviyesine göre uyarlanır: yeni öğrenci kolaydan başlar, art arda 3 doğruyla
              zorlaşır. Kanal, öğrenci uygulamasındaki kanal ile aynı olmalı.
            </p>
          </details>

          {error && ready && (
            <Alert tone="danger" className="mt-4 text-base">
              {error}
            </Alert>
          )}
        </Panel>
          </>
        )}

        <Panel>
          <h2 className="mb-2 text-lg font-bold text-brand-deep">Son yayınlar</h2>
          {log.length === 0 ? (
            <p className="text-subtle">Henüz yayın yok. Yayınladığınız paketler burada listelenir.</p>
          ) : (
            <ul className="divide-y-2 divide-muted">
              {log.map((entry) => (
                <li key={entry.time} className="flex items-center gap-3 py-2.5">
                  <span className="w-12 shrink-0 text-sm text-subtle tabular-nums">
                    {new Date(entry.time).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-mono">{entry.packet}</span>
                  <Badge tone={entry.mode === "ggwave" ? "success" : "warning"}>
                    {entry.mode === "ggwave" ? "Sesle" : "Elle"}
                  </Badge>
                  <Button variant="ghost" size="sm" onClick={() => copy(entry.packet)}>
                    {copied === entry.packet ? "Kopyalandı" : "Kopyala"}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="space-y-6 lg:sticky lg:top-20">
        {/* 3. Yayınla: sayfanın odağı */}
        <section className="overflow-hidden rounded-[20px] bg-brand-deep p-6 text-white">
          <h2 className="mb-4 flex items-center gap-3 text-xl font-bold">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-sun text-base font-bold text-brand-deep">
              {mode === "plan" ? 3 : 2}
            </span>
            Sesle yayınla
          </h2>

          <div className="mb-4 flex items-center gap-5">
            <Speaker live={publishing} />
            <p className="min-w-0 flex-1 text-lg text-white/85">
              {packet && mode === "konu"
                ? `Konu anlatımı: ${topic.title}. ${topic.paragraphs.length} paragraf, soru yok. Kanal ${packet.channel}, paket no ${packet.seq}.`
                : packet && mode === "ders"
                ? `Kesir dersi: ${lesson.title}. ${lesson.notes.length} not, ${questions.length} alıştırma. Kanal ${packet.channel}, paket no ${packet.seq}.`
                : packet
                ? `${questions.length} soru, ${zorlukLabel?.toLocaleLowerCase("tr-TR")}${
                    form.odak !== "0" && odakLabel ? `, odak ${odakLabel.toLocaleLowerCase("tr-TR")}` : ""
                  }. Kanal ${packet.channel}, paket no ${packet.seq}.`
                : `${MODE_NOUN[mode].title} hazır olunca paket burada görünür.`}
            </p>
          </div>
          {!ready ? (
            <p className="text-xl text-white/70">Hazırlanıyor…</p>
          ) : packetText ? (
            <PacketChars text={packetText} />
          ) : (
            <p className="text-xl font-semibold text-sun">{MODE_NOUN[mode].title} geçersiz. Soldaki kırmızı alanı düzeltin.</p>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={publish}
              disabled={!packet || !ready || publishing}
              className={cn(
                "press flex h-14 flex-1 items-center justify-center gap-2 rounded-2xl bg-sun px-6 text-lg font-bold text-brand-deep [--press-color:#a87a06] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white sm:flex-none",
                !publishing && "disabled:bg-white/15 disabled:text-white/50 disabled:shadow-none",
              )}
            >
              {publishing ? "Çalınıyor…" : isSent ? "Tekrar yayınla" : "Sesle yayınla"}
            </button>
            <button
              type="button"
              onClick={() => copy(packetText)}
              disabled={!packetText || publishing}
              className="h-14 rounded-2xl border-2 border-white/40 px-5 font-semibold text-white transition hover:bg-white/10 focus-visible:outline-3 focus-visible:outline-sun disabled:opacity-50"
            >
              {copied === packetText && packetText ? "Kopyalandı" : "Kopyala"}
            </button>
            <button
              type="button"
              onClick={downloadWav}
              disabled={!packetText || publishing || saving}
              title="Radyoda, okul anonsunda ya da mesajla paylaşmak için"
              className="h-14 rounded-2xl border-2 border-white/40 px-5 font-semibold text-white transition hover:bg-white/10 focus-visible:outline-3 focus-visible:outline-sun disabled:opacity-50"
            >
              {saving ? "Hazırlanıyor…" : "Ses dosyası indir"}
            </button>
          </div>
          {saveError && (
            <p className="mt-3 font-semibold text-sun">Ses dosyası oluşturulamadı. Sayfayı yenileyip tekrar deneyin.</p>
          )}

          <p className="mt-4 min-h-12 text-base text-white/85" role="status">
            {publishing
              ? "Paket hoparlörden 3 kez çalınıyor. Telefonlar hoparlörü duyacak kadar yakın olsun."
              : isSent && published.mode === "ggwave"
                ? `Yayınlandı. Dinleyen telefonlar ${MODE_NOUN[mode].acc} açmış olmalı. Geç kalanlar için tekrar yayınlayabilirsiniz.`
                : packet && published && !isSent && published.mode === "ggwave"
                  ? `${MODE_NOUN[mode].title} değişti. Yeni paket henüz yayınlanmadı.`
                  : "Paket hoparlörden 3 kez çalınır. Ses dosyasını indirip radyoda ya da mesajla da paylaşabilirsiniz."}
          </p>

          {isSent && published.mode === "yok" && (
            <div className="mt-2 rounded-2xl bg-white p-4 text-foreground">
              <p className="font-semibold text-amber-800">
                Ses çalınamadı. Öğrenci uygulamasında “Paketi elle gir” bölümüne bu paketi yazdırın:
              </p>
              <p className="my-3 font-mono text-3xl font-bold break-all sm:text-4xl">{published.packet}</p>
            </div>
          )}
        </section>

        {mode === "ders" && <LessonPreview notes={lesson.notes} questions={questions} />}
        {mode === "konu" && topic && <TopicPreview topic={topic} />}

        {mode === "plan" && (
        <Panel>
          <h2 className="mb-1 text-lg font-bold text-brand-deep">Öğrencinin göreceği sorular</h2>
          <p className="mb-4 text-sm text-subtle">Örnek sorular. Telefonda dört işlem soruları öğrencinin seviyesine göre uyarlanır (yeni öğrenci kolaydan başlar, art arda 3 doğruyla zorlaşır). İşaretli seçenek doğru cevaptır.</p>
          {questions.length === 0 ? (
            <p className="rounded-2xl border-2 border-dashed border-line p-6 text-center text-subtle">
              Plan geçerli olunca sorular burada görünür.
            </p>
          ) : (
            <>
              <div role="tablist" className="mb-3 grid grid-cols-3 gap-2">
                {SUBJECTS.map(({ key, label }) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === key}
                    disabled={counts[key] === 0}
                    onClick={() => setTab(key)}
                    className={cn(
                      "flex items-center justify-center gap-2 rounded-xl border-2 px-2 py-2 text-sm font-semibold transition",
                      "focus-visible:outline-3 focus-visible:outline-sun disabled:cursor-not-allowed disabled:opacity-40",
                      activeTab === key ? SUBJECT_TONE[key].tabOn : "border-line bg-white text-subtle hover:text-foreground",
                    )}
                  >
                    {label}
                    <span className="tabular-nums opacity-80">{counts[key]}</span>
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
        </Panel>
        )}
      </div>
    </div>
  );
}

// Panel genelinde APK ile aynı yüzeyler: 2 px çerçeve, gölgesiz kart, "tuş" düğmeler
const FIELD = "border-2 rounded-xl focus:ring-0 focus:outline-3 focus:outline-sun";
const PRIMARY = "press rounded-2xl font-bold";
const SECONDARY = "press rounded-2xl border-2 border-line [--press-color:var(--color-line)]";

const SUBJECT_TONE: Record<Subject, { box: string; text: string; tabOn: string }> = {
  mat: { box: "border-mat/30 bg-mat-soft", text: "text-mat", tabOn: "border-mat bg-mat-soft text-mat" },
  turkce: {
    box: "border-turkce/30 bg-turkce-soft",
    text: "text-turkce",
    tabOn: "border-turkce bg-turkce-soft text-turkce",
  },
  fen: { box: "border-fen/30 bg-fen-soft", text: "text-fen", tabOn: "border-fen bg-fen-soft text-fen" },
};

export function Panel({ children }: { children: React.ReactNode }) {
  return <section className="rounded-[20px] border-2 border-line bg-white p-6">{children}</section>;
}

function StepTitle({ n, hint, children }: { n: number; hint?: string; children: React.ReactNode }) {
  return (
    <h2 className="mb-2 flex items-center gap-3 text-xl font-bold text-brand-deep">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand text-base font-bold text-white">
        {n}
      </span>
      {children}
      {hint && <span className="hidden text-sm font-normal text-subtle sm:inline">{hint}</span>}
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
      className="press flex h-12 w-full shrink-0 items-center @[11rem]:w-12 justify-center rounded-xl border-2 border-line bg-white text-2xl font-bold [--press-color:var(--color-line)] focus-visible:outline-3 focus-visible:outline-sun disabled:opacity-40"
    >
      {children}
    </button>
  );
}

/** Hoparlör: yayın sırasında öğrencinin dinleme ekranındaki gibi yankı halkaları yayılır. */
function Speaker({ live }: { live: boolean }) {
  return (
    <div className={cn("relative grid size-20 shrink-0 place-items-center text-sun", live && "echo-live")} aria-hidden>
      <span className="echo-ring" />
      <span className="echo-ring" />
      <span className="echo-ring" />
      <span className="relative grid size-20 place-items-center rounded-full bg-sun text-brand-deep">
        <svg viewBox="0 0 24 24" className="size-9" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" />
          <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" />
        </svg>
      </span>
    </div>
  );
}

/** Paketi karakter kutularına böler: projeksiyonda ve elle yazarken okunur. */
function PacketChars({ text }: { text: string }) {
  if (text.length > 16) return <p className="font-mono text-xl break-all sm:text-2xl">{text}</p>;
  return (
    <div
      className="grid gap-1.5"
      style={{ gridTemplateColumns: `repeat(${text.length}, minmax(0, 1fr))` }}
      aria-label={`Paket: ${text}`}
    >
      {Array.from(text).map((c, i) => (
        <span
          key={i}
          className="flex h-12 items-center justify-center rounded-lg bg-white/12 font-mono text-2xl font-semibold sm:h-16 sm:text-3xl"
        >
          {c}
        </span>
      ))}
    </div>
  );
}

export function QuestionItem({ q, n }: { q: Question; n: number }) {
  return (
    <li className="rounded-2xl bg-muted px-4 py-3">
      <div className="flex gap-2">
        <span className="shrink-0 font-semibold text-subtle tabular-nums">{n}.</span>
        <div className="min-w-0 flex-1">
          <p className="whitespace-pre-line">{q.text}</p>
          {q.choices && q.choices.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {q.choices.map((c) => (
                <span
                  key={c}
                  className={cn(
                    "rounded-lg border-2 px-2 py-0.5 text-sm",
                    c === q.answer ? "border-fen bg-fen-soft font-semibold text-fen" : "border-line bg-white",
                  )}
                >
                  {c === q.answer && "✓ "}
                  {c}
                </span>
              ))}
            </div>
          ) : (
            <p className="mt-1 text-sm text-fen">
              Cevap: <span className="font-semibold">{q.answer}</span>
            </p>
          )}
        </div>
      </div>
    </li>
  );
}
