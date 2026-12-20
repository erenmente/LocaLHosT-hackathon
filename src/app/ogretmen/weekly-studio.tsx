"use client";

/**
 * Haftalık program (W paketi): öğretmen 1, 3, 5 ya da 7 günlük programı kendisi hazırlar, tek ses yayınıyla gönderir.
 * Yapay zekâ kullanılmaz. Protokol, konu desteği ve soru sayıları core'dan gelir (shared/yanki/weekly.ts,
 * shared/yanki/seed/weekly-support.ts); taslak ve yayın numarası kuralları src/lib/weekly-draft.ts içinde.
 * Ses: packetToWav (ggwave) ile üretilen WAV hem çalınır hem indirilir; böylece yayın durdurulabilir.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { WEEKLY_LENGTHS } from "@shared/yanki/weekly";
import { topicSupport } from "@shared/yanki/seed/weekly-support";
import { Badge, Label } from "@/components/ui";
import { cn } from "@/lib/cn";
import {
  activeDays,
  addDays,
  broadcastIdFor,
  buildPacket,
  commitBroadcast,
  defaultDraft,
  draftError,
  EMPTY_BROADCAST,
  findTopicSafe,
  fitQuestions,
  formatTurkishDate,
  initialBroadcastId,
  MAX_START,
  MIN_START,
  normalizeBroadcast,
  normalizeDraft,
  programKey,
  questionOptions,
  REPEAT_OPTIONS,
  SUBJECT_KEYS,
  SUBJECT_LABELS,
  topicsOf,
  totalQuestions,
  turkishDayName,
  wavSeconds,
  type BroadcastState,
  type ProgramLength,
  type SubjectKey,
  type WeeklyDraft,
} from "@/lib/weekly-draft";

const LS_DRAFT = "yanki.haftalik.taslak";
const LS_BROADCAST = "yanki.haftalik.yayin";
const LS_CHANNEL = "yanki.kanal"; // günlük planın kanalı, ilk açılışta varsayılan olarak okunur

const FIELD = "h-12 w-full rounded-xl border-2 border-line bg-white px-3 text-lg focus:outline-3 focus:outline-sun";

const SUBJECT_TONE: Record<SubjectKey, string> = {
  mat: "border-mat/40 bg-mat-soft text-mat",
  turkce: "border-turkce/40 bg-turkce-soft text-turkce",
  fen: "border-fen/40 bg-fen-soft text-fen",
};

function localToday(): string {
  // sv-SE biçimi YYYY-MM-DD verir; öğretmenin yerel takvim günü
  return new Date().toLocaleDateString("sv-SE");
}

type Wav = { text: string; repeat: number; blob: Blob; seconds: number };
type Status = { tone: "info" | "ok" | "error"; text: string } | null;

export function WeeklyStudio() {
  const [ready, setReady] = useState(false);
  const [draft, setDraft] = useState<WeeklyDraft>(() => defaultDraft("2026-01-01", 7, 0));
  const [broadcast, setBroadcast] = useState<BroadcastState>(EMPTY_BROADCAST);
  const [firstId, setFirstId] = useState(0);
  const [wav, setWav] = useState<Wav | null>(null);
  const [wavError, setWavError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [status, setStatus] = useState<Status>(null);
  const [channelText, setChannelText] = useState("7");
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const urlRef = useRef<string | null>(null);

  // Taslak ve yayın numarası yalnızca istemcide, ilk yüklemede okunur
  useEffect(() => {
    const today = localToday();
    const savedChannel = Number(localStorage.getItem(LS_CHANNEL));
    const fallback = defaultDraft(today, Number.isInteger(savedChannel) && savedChannel >= 0 && savedChannel <= 255 && localStorage.getItem(LS_CHANNEL) !== null ? savedChannel : 7);
    let saved: unknown = null;
    let savedBroadcast: unknown = null;
    try {
      saved = JSON.parse(localStorage.getItem(LS_DRAFT) ?? "null");
      savedBroadcast = JSON.parse(localStorage.getItem(LS_BROADCAST) ?? "null");
    } catch {
      /* bozuk kayıt: varsayılanla devam */
    }
    /* eslint-disable react-hooks/set-state-in-effect -- localStorage yalnızca ilk yüklemede okunur */
    const initial = normalizeDraft(saved, fallback);
    setDraft(initial);
    setChannelText(String(initial.channel));
    setBroadcast(normalizeBroadcast(savedBroadcast));
    setFirstId(initialBroadcastId());
    setReady(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  // Taslak her değişiklikte saklanır
  useEffect(() => {
    if (ready) localStorage.setItem(LS_DRAFT, JSON.stringify(draft));
  }, [draft, ready]);

  // Sayfadan çıkınca sesi durdur
  useEffect(
    () => () => {
      audioRef.current?.pause();
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    },
    [],
  );

  const days = activeDays(draft);
  const error = ready ? draftError(draft) : null;
  const key = programKey(draft);
  const next = broadcastIdFor(broadcast, key, firstId);
  const packetText = useMemo(() => {
    if (!ready || error) return null;
    try {
      return buildPacket(draft, next.id).text;
    } catch {
      return null;
    }
  }, [ready, error, draft, next.id]);

  // Gerçek ses: WAV'ı önceden üret (süre ve indirme için). Çalma da bu dosyayı kullanır.
  useEffect(() => {
    if (!packetText) return;
    let cancelled = false;
    (async () => {
      try {
        const { packetToWav } = await import("@shared/yanki/wave");
        const blob = await packetToWav(packetText, { repeat: draft.repeat });
        if (!cancelled) {
          setWav({ text: packetText, repeat: draft.repeat, blob, seconds: wavSeconds(blob.size) });
          setWavError(null);
        }
      } catch (e) {
        console.error("WAV üretilemedi", e);
        if (!cancelled) setWavError("Ses üretilemedi. Paketi öğrenci uygulamasına elle yazdırabilirsiniz.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [packetText, draft.repeat]);

  const currentWav = wav && wav.text === packetText && wav.repeat === draft.repeat ? wav : null;

  function update(fn: (d: WeeklyDraft) => WeeklyDraft) {
    setDraft((d) => fn(d));
    setStatus(null);
  }

  function setDay(i: number, topic: number, questions?: number) {
    update((d) => ({
      ...d,
      days: d.days.map((x, j) => (j === i ? { topic, questions: fitQuestions(topic, questions ?? x.questions) } : x)),
    }));
  }

  function setChannel(value: string) {
    setChannelText(value);
    const n = value.trim() === "" ? NaN : Number(value);
    if (Number.isInteger(n) && n >= 0 && n <= 255) update((d) => ({ ...d, channel: n }));
  }
  const channelValid = channelText === String(draft.channel);

  /** Yayın numarasını kesinleştirir ve saklar (sesle yayın ya da WAV indirme). */
  function commit() {
    if (!packetText) return;
    const state = commitBroadcast(broadcast, key, next.id, packetText);
    setBroadcast(state);
    localStorage.setItem(LS_BROADCAST, JSON.stringify(state));
  }

  async function play() {
    if (!packetText || !currentWav) return;
    stop();
    commit();
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = URL.createObjectURL(currentWav.blob);
    const audio = new Audio(urlRef.current);
    audioRef.current = audio;
    audio.onended = () => {
      setPlaying(false);
      setStatus({ tone: "ok", text: `Yayınlandı (yayın no ${next.id}). Geç kalan telefonlar için tekrar yayınlayabilirsiniz; aynı paket çalınır.` });
    };
    try {
      setPlaying(true);
      setStatus({ tone: "info", text: `Program hoparlörden ${draft.repeat} kez çalınıyor. Telefonlar hoparlörü duyacak kadar yakın olsun.` });
      await audio.play();
    } catch (e) {
      console.error("Ses çalınamadı", e);
      setPlaying(false);
      setStatus({ tone: "error", text: `Ses çalınamadı. Öğrenci uygulamasında “Paketi elle gir” bölümüne şu paketi yazdırın: ${packetText}` });
    }
  }

  function stop() {
    const audio = audioRef.current;
    if (!audio) return;
    audio.onended = null;
    audio.pause();
    audioRef.current = null;
    if (playing) setStatus({ tone: "info", text: "Yayın durduruldu. Tekrar başlatınca aynı paket çalınır." });
    setPlaying(false);
  }

  function download() {
    if (!packetText || !currentWav) return;
    commit();
    const url = URL.createObjectURL(currentWav.blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `yanki-haftalik-kanal${draft.channel}-yayin${next.id}.wav`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus({ tone: "ok", text: `WAV indirildi (yayın no ${next.id}). Radyodan ya da kayıttan çalınabilir.` });
  }

  const endDate = addDays(draft.startDate, draft.length - 1);
  const total = totalQuestions(draft);

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
      <div className="space-y-6">
        {/* 1. Program ayarları */}
        <section className="rounded-[20px] border-2 border-line bg-white p-6">
          <Step n={1}>Programı ayarla</Step>
          <p className="mb-4 text-subtle">
            Programı siz belirlersiniz; yapay zekâ kullanılmaz. Ses yalnızca konu numaralarını ve soru sayılarını taşır,
            konu anlatımı ve sorular telefonda hazırdır.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="w-kanal">Yayın kanalı (sınıf no)</Label>
              <input
                id="w-kanal"
                type="number"
                inputMode="numeric"
                min={0}
                max={255}
                value={channelText}
                onChange={(e) => setChannel(e.target.value)}
                aria-invalid={!channelValid}
                className={cn(FIELD, "tabular-nums", !channelValid && "border-red-500 bg-red-50")}
              />
              {!channelValid && <p className="mt-1 text-sm text-red-800">Kanal 0–255 arasında olmalı.</p>}
            </div>
            <div>
              <Label htmlFor="w-baslangic">Başlangıç tarihi</Label>
              <input
                id="w-baslangic"
                type="date"
                min={MIN_START}
                max={MAX_START}
                value={draft.startDate}
                onChange={(e) => e.target.value && update((d) => ({ ...d, startDate: e.target.value }))}
                className={cn(FIELD, "tabular-nums")}
              />
            </div>
          </div>
          <p className="mt-4 mb-1 text-sm font-medium">Program uzunluğu</p>
          <div role="radiogroup" aria-label="Program uzunluğu" className="grid grid-cols-4 gap-2">
            {WEEKLY_LENGTHS.map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={draft.length === n}
                onClick={() => update((d) => ({ ...d, length: n as ProgramLength }))}
                className={cn(
                  "h-14 rounded-2xl border-2 text-lg font-bold transition focus-visible:outline-3 focus-visible:outline-sun",
                  draft.length === n ? "border-brand bg-brand-soft text-brand-deep" : "border-line bg-white text-subtle hover:border-brand/40",
                )}
              >
                {n} gün
              </button>
            ))}
          </div>
        </section>

        {/* 2. Günler */}
        <section className="space-y-4">
          <h2 className="flex items-center gap-3 px-1 text-xl font-bold text-brand-deep">
            <StepBadge n={2} />
            Günleri seç
          </h2>
          {days.map((day, i) => (
            <DayCard
              key={i}
              index={i}
              date={addDays(draft.startDate, i)}
              topic={day.topic}
              questions={day.questions}
              onTopic={(topic) => setDay(i, topic)}
              onQuestions={(q) => setDay(i, day.topic, q)}
            />
          ))}
        </section>
      </div>

      {/* 3. Özet ve yayın */}
      <div className="space-y-6 lg:sticky lg:top-20">
        <section className="rounded-[20px] bg-brand-deep p-6 text-white">
          <h2 className="mb-4 flex items-center gap-3 text-xl font-bold">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-sun text-base font-bold text-brand-deep">3</span>
            Özet ve yayın
          </h2>

          {!ready ? (
            <p className="text-xl text-white/70">Hazırlanıyor…</p>
          ) : (
            <>
              <dl className="grid grid-cols-2 gap-3">
                <Fact label="Başlangıç" value={formatTurkishDate(draft.startDate)} wide />
                <Fact label="Bitiş" value={formatTurkishDate(endDate)} wide />
                <Fact label="Toplam gün" value={String(draft.length)} />
                <Fact label="Toplam soru" value={String(total)} />
                <Fact label="Yayın kanalı" value={String(draft.channel)} />
                <Fact label={next.repeat ? "Yayın no (tekrar)" : "Yayın no (yeni)"} value={String(next.id)} />
                <Fact label="Paket boyutu" value={packetText ? `${packetText.length} bayt` : "–"} />
                <Fact
                  label="Tahmini ses süresi"
                  value={currentWav ? `${currentWav.seconds.toFixed(1).replace(".", ",")} sn` : packetText ? "Hesaplanıyor…" : "–"}
                />
              </dl>

              <ol className="mt-4 space-y-1.5 rounded-2xl bg-white/10 p-4">
                {days.map((day, i) => {
                  const t = findTopicSafe(day.topic);
                  return (
                    <li key={i} className="flex gap-3 text-base">
                      <span className="w-28 shrink-0 font-semibold text-sun">
                        {i + 1}. {turkishDayName(addDays(draft.startDate, i))}
                      </span>
                      <span className="min-w-0 flex-1">
                        {t.title}
                        <span className="text-white/70"> · {day.questions > 0 ? `${day.questions} soru` : "yalnızca anlatım"}</span>
                      </span>
                    </li>
                  );
                })}
              </ol>

              {error ? (
                <p className="mt-4 rounded-2xl bg-white p-4 font-semibold text-red-800">{error}</p>
              ) : (
                packetText && <p className="mt-4 font-mono text-xl break-all sm:text-2xl" aria-label="Paket">{packetText}</p>
              )}

              <div className="mt-4 flex items-center gap-3">
                <label htmlFor="w-tekrar" className="text-base text-white/85">
                  Tekrar sayısı
                </label>
                <select
                  id="w-tekrar"
                  value={draft.repeat}
                  onChange={(e) => update((d) => ({ ...d, repeat: Number(e.target.value) }))}
                  className="h-11 rounded-xl border-2 border-white/40 bg-brand-deep px-3 text-lg text-white focus:outline-3 focus:outline-sun"
                >
                  {REPEAT_OPTIONS.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mt-5 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={play}
                  disabled={!currentWav || playing || !channelValid}
                  className="press flex h-14 w-full items-center justify-center rounded-2xl bg-sun px-6 text-lg font-bold text-brand-deep [--press-color:#a87a06] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white disabled:bg-white/15 disabled:text-white/50 disabled:shadow-none"
                >
                  {playing ? "Çalınıyor…" : "Programı sesle yayınla"}
                </button>
                <button
                  type="button"
                  onClick={stop}
                  disabled={!playing}
                  className="h-14 flex-1 rounded-2xl border-2 border-white/40 px-5 font-semibold text-white transition hover:bg-white/10 focus-visible:outline-3 focus-visible:outline-sun disabled:opacity-50"
                >
                  Yayını durdur
                </button>
                <button
                  type="button"
                  onClick={download}
                  disabled={!currentWav || !channelValid}
                  className="h-14 flex-1 rounded-2xl border-2 border-white/40 px-5 font-semibold text-white transition hover:bg-white/10 focus-visible:outline-3 focus-visible:outline-sun disabled:opacity-50"
                >
                  WAV dosyasını indir
                </button>
              </div>

              <p
                className={cn("mt-4 min-h-12 text-base", status?.tone === "error" ? "font-semibold text-sun" : "text-white/85")}
                role="status"
              >
                {wavError ??
                  status?.text ??
                  (next.repeat
                    ? "Bu program daha önce yayınlandı. Tekrar yayında aynı paket ve aynı yayın numarası kullanılır."
                    : "Yeni program: yayınlayınca yeni bir yayın numarası alır.")}
              </p>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

function DayCard({
  index,
  date,
  topic,
  questions,
  onTopic,
  onQuestions,
}: {
  index: number;
  date: string;
  topic: number;
  questions: number;
  onTopic: (topic: number) => void;
  onQuestions: (q: number) => void;
}) {
  const t = findTopicSafe(topic);
  const options = questionOptions(topic);
  const readingOnly = options.length === 0;
  const support = topicSupport(topic);
  return (
    <article className="rounded-[20px] border-2 border-line bg-white p-5">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-2xl font-bold text-brand-deep">
          {index + 1}. Gün — {turkishDayName(date)}
        </h3>
        <span className="text-subtle tabular-nums">{formatTurkishDate(date).replace(/ \S+$/, "")}</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1.6fr)]">
        <div>
          <Label htmlFor={`w-ders-${index}`}>Ders</Label>
          <select
            id={`w-ders-${index}`}
            value={t.subject}
            onChange={(e) => {
              // Ders değişince önce soru destekli ilk konu seçilir
              const list = topicsOf(e.target.value as SubjectKey);
              onTopic((list.find((x) => questionOptions(x.no).length > 0) ?? list[0]).no);
            }}
            className={cn(FIELD, "font-semibold", SUBJECT_TONE[t.subject])}
          >
            {SUBJECT_KEYS.map((s) => (
              <option key={s} value={s}>
                {SUBJECT_LABELS[s]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <Label htmlFor={`w-konu-${index}`}>Konu</Label>
          <select id={`w-konu-${index}`} value={topic} onChange={(e) => onTopic(Number(e.target.value))} className={FIELD}>
            {topicsOf(t.subject).map((x) => (
              <option key={x.no} value={x.no}>
                {x.title}
                {questionOptions(x.no).length === 0 ? " (yalnızca anlatım)" : ""}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="mr-1 text-sm font-medium">Soru sayısı</span>
        {readingOnly ? (
          <>
            <Badge tone="warning">Yalnızca konu anlatımı</Badge>
            <select disabled aria-label="Soru sayısı" className="h-10 rounded-xl border-2 border-line bg-muted px-3 text-subtle">
              <option>0</option>
            </select>
          </>
        ) : (
          options.map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={questions === n}
              onClick={() => onQuestions(n)}
              className={cn(
                "h-11 min-w-14 rounded-xl border-2 px-3 text-lg font-bold tabular-nums transition focus-visible:outline-3 focus-visible:outline-sun",
                questions === n ? "border-brand bg-brand text-white" : "border-line bg-white text-subtle hover:border-brand/40",
              )}
            >
              {n}
            </button>
          ))
        )}
      </div>
      {support && <p className="mt-2 text-sm text-subtle">{support.note}</p>}
    </article>
  );
}

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <h2 className="mb-2 flex items-center gap-3 text-xl font-bold text-brand-deep">
      <StepBadge n={n} />
      {children}
    </h2>
  );
}

function StepBadge({ n }: { n: number }) {
  return (
    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand text-base font-bold text-white">{n}</span>
  );
}

function Fact({ label, value, wide }: { label: string; value: string; wide?: boolean }) {
  return (
    <div className={cn("rounded-2xl bg-white/10 px-4 py-2.5", wide && "col-span-2 sm:col-span-1")}>
      <dt className="text-sm text-white/70">{label}</dt>
      <dd className="text-lg font-semibold">{value}</dd>
    </div>
  );
}
