/**
 * YANKI ses katmanı: paketi ggwave ile sese çevirir, sesten geri çözer.
 * Öğretmen paneli (sendPacket, packetToWav) ve öğrenci APK'sı (listen) ortak kullanır.
 * ggwave yalnızca istemcide, ilk gerektiğinde `await import("ggwave")` ile yüklenir.
 * Next.js veya Capacitor import etme: yalnızca tarayıcı API'si (Web Audio, getUserMedia).
 * Ayrıntı: docs/02-mimari.md bölüm 5.
 */
import type { GGWaveModule } from "ggwave";

/** Varsayılan örnekleme hızı (ggwave'in iç hızı da 48 kHz). */
const DEFAULT_SAMPLE_RATE = 48000;
/** Tekrarlar arasındaki sessizlik (saniye). */
const GAP_SECONDS = 0.5;
/** ggwave ses şiddeti (1–100). 50 → tepe genliği ~0,49, kırpma yok. */
const DEFAULT_VOLUME = 50;
/** ggwave'in değişken uzunluklu paket sınırı (bayt). */
const MAX_PAYLOAD = 140;
/** Mikrofon blok boyu (ScriptProcessorNode); decodeSamples da aynı boyla parça parça çözer. */
const MIC_BUFFER = 2048;

let ggwavePromise: Promise<GGWaveModule> | null = null;
/** Gönderim için tek ggwave örneği; örnekleme hızı değişirse yenilenir (ggwave en fazla 4 örneğe izin verir). */
let encoder: { rate: number; id: number } | null = null;

/** ggwave'i bir kez yükler, sonra aynı örneği döner. */
function loadGgwave(): Promise<GGWaveModule> {
  if (!ggwavePromise) {
    ggwavePromise = import("ggwave")
      .then(async (mod) => {
        // CommonJS paketi: Node ve Vite'ta fabrika `default` altında gelir
        const factory = (mod as { default?: unknown }).default ?? mod;
        const ggwave = await (factory as typeof mod.default)({ print: () => {}, printErr: () => {} });
        ggwave.disableLog();
        return ggwave;
      })
      .catch((e: unknown) => {
        ggwavePromise = null; // sonraki denemede yeniden yüklensin
        throw e instanceof Error ? e : new Error(String(e));
      });
  }
  return ggwavePromise;
}

/** Verilen hız ve kipte (RX/TX) bir ggwave örneği açar. */
function createInstance(ggwave: GGWaveModule, sampleRate: number, mode: number): number {
  const p = ggwave.getDefaultParameters();
  p.sampleRateInp = sampleRate;
  p.sampleRateOut = sampleRate;
  p.sampleFormatInp = ggwave.SampleFormat.GGWAVE_SAMPLE_FORMAT_F32;
  p.sampleFormatOut = ggwave.SampleFormat.GGWAVE_SAMPLE_FORMAT_F32;
  p.operatingMode = mode;
  const id = ggwave.init(p);
  if (id < 0) throw new Error("Ses çözücü başlatılamadı (ggwave örneği açılamadı).");
  return id;
}

function checkText(text: string): void {
  if (!text) throw new Error("Gönderilecek paket boş.");
  if (text.length > MAX_PAYLOAD) throw new Error(`Paket en fazla ${MAX_PAYLOAD} karakter olabilir (gelen: ${text.length}).`);
  // ggwave metni bayt olarak taşır; paketler ASCII
  if (!/^[\x20-\x7e]+$/.test(text)) throw new Error("Paket yalnızca ASCII karakter içermeli.");
}

/** Metni tek seferlik ggwave sesine (Float32, -1..1) çevirir. */
async function encodeOnce(text: string, sampleRate: number, volume: number): Promise<Float32Array> {
  checkText(text);
  const ggwave = await loadGgwave();
  if (!encoder || encoder.rate !== sampleRate) {
    if (encoder) ggwave.free(encoder.id);
    encoder = null; // createInstance hata verirse serbest bırakılmış örnek kalmasın
    encoder = { rate: sampleRate, id: createInstance(ggwave, sampleRate, ggwave.GGWAVE_OPERATING_MODE_TX) };
  }
  const vol = Math.max(1, Math.min(100, Math.round(volume)));
  const bytes = ggwave.encode(encoder.id, text, ggwave.ProtocolId.GGWAVE_PROTOCOL_AUDIBLE_FAST, vol);
  // Dönen dizi WASM belleğine bakıyor: kopyala
  return new Float32Array(bytes.slice().buffer);
}

/** Paketi repeat kez, aralarına sessizlik koyarak tek sinyalde birleştirir. */
function repeatWithGaps(once: Float32Array, sampleRate: number, repeat: number, edges = false): Float32Array {
  const gap = Math.round(GAP_SECONDS * sampleRate);
  const count = Math.max(1, Math.floor(repeat));
  const edge = edges ? gap : 0;
  const out = new Float32Array(edge * 2 + once.length * count + gap * (count - 1));
  for (let i = 0; i < count; i++) out.set(once, edge + i * (once.length + gap));
  return out;
}

function getAudioContextClass(): typeof AudioContext {
  const g = globalThis as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
  const AC = g.AudioContext ?? g.webkitAudioContext;
  if (!AC) throw new Error("Bu cihaz ses çalmayı/dinlemeyi desteklemiyor.");
  return AC;
}

/** Bayt dizisini metne çevirir (WASM belleğinden kopyalayarak). */
function bytesToText(bytes: Int8Array): string {
  return new TextDecoder().decode(new Uint8Array(bytes.slice().buffer));
}

/** Float32 örneklerin baytlarına ggwave'in istediği biçimde bakar (kopyalamadan). */
function asBytes(samples: Float32Array): Int8Array {
  return new Int8Array(samples.buffer, samples.byteOffset, samples.byteLength);
}

/** Test ve .wav için: metni verilen hızda tek seferlik ggwave sesine çevirir. */
export function encodeToSamples(text: string, sampleRate: number = DEFAULT_SAMPLE_RATE): Promise<Float32Array> {
  return encodeOnce(text, sampleRate, DEFAULT_VOLUME);
}

/**
 * Parça parça gelen sesi 48 kHz'e çeviren akışlı doğrusal yeniden örnekleyici.
 * Neden: ggwave'in kendi giriş dönüştürücüsü 44,1 kHz'de 1024/2048'lik bloklarla paketi
 * hiç çözemiyor (testte ölçüldü). Bu yüzden ggwave'e her zaman 48 kHz veriyoruz.
 */
function createResampler(from: number, to: number): (input: Float32Array) => Float32Array {
  if (from === to) return (input) => input;
  const step = from / to; // bir çıkış örneği başına giriş örneği
  let pos = 0; // sıradaki çıkışın giriş konumu (bu bloğun başına göre; -1 = önceki bloğun son örneği)
  let last = 0; // önceki bloğun son örneği
  return (input) => {
    const n = input.length;
    if (n === 0) return input;
    const out = new Float32Array(Math.max(0, Math.floor((n - 1 - pos) / step) + 1));
    let k = 0;
    while (pos <= n - 1 && k < out.length) {
      const j = Math.floor(pos);
      const f = pos - j;
      const a = j < 0 ? last : input[j];
      const b = j + 1 < n ? input[j + 1] : a;
      out[k++] = a + (b - a) * f;
      pos += step;
    }
    pos -= n;
    last = input[n - 1];
    return k === out.length ? out : out.subarray(0, k);
  };
}

/**
 * ggwave çözücüsü: girişi 48 kHz'e çevirir ve ggwave'e tam çerçeveler (samplesPerFrame = 1024) halinde verir.
 * Neden çerçeve: ggwave.decode 1024'ün katı olmayan bloğun artanını sessizce atıyor (1000'lik bloklarla hiç çözmüyor; testte ölçüldü).
 */
function createDecoder(ggwave: GGWaveModule, sampleRate: number) {
  const params = ggwave.getDefaultParameters();
  const frame = new Float32Array(params.samplesPerFrame);
  let filled = 0;
  const id = createInstance(ggwave, DEFAULT_SAMPLE_RATE, ggwave.GGWAVE_OPERATING_MODE_RX);
  const resample = createResampler(sampleRate, DEFAULT_SAMPLE_RATE);
  let freed = false;
  return {
    /** Bir ses bloğunu (herhangi bir boyda) işler; paket çözüldüyse metnini döner. */
    push(block: Float32Array): string | null {
      if (freed) return null;
      const input = resample(block);
      let text: string | null = null;
      for (let i = 0; i < input.length; ) {
        const take = Math.min(frame.length - filled, input.length - i);
        frame.set(input.subarray(i, i + take), filled);
        filled += take;
        i += take;
        if (filled === frame.length) {
          filled = 0;
          const res = ggwave.decode(id, asBytes(frame));
          if (res.length > 0) text = bytesToText(res);
        }
      }
      return text;
    },
    free() {
      if (freed) return;
      freed = true;
      ggwave.free(id);
    },
  };
}

/** Test için: kayıttaki tüm paketleri çözer (mikrofondaki gibi bloklar halinde). */
export async function decodeSamples(samples: Float32Array, sampleRate: number = DEFAULT_SAMPLE_RATE): Promise<string[]> {
  const ggwave = await loadGgwave();
  const decoder = createDecoder(ggwave, sampleRate);
  const found: string[] = [];
  try {
    for (let i = 0; i < samples.length; i += MIC_BUFFER) {
      const text = decoder.push(samples.subarray(i, i + MIC_BUFFER));
      if (text !== null) found.push(text);
    }
  } finally {
    decoder.free();
  }
  return found;
}

/** Paketi hoparlörden çalar (repeat kez, aralarda ~0,5 sn sessizlik). Çalma bitince tamamlanır. */
export async function sendPacket(text: string, opts: { repeat?: number; volume?: number; signal?: AbortSignal } = {}): Promise<void> {
  const abort = opts.signal;
  abort?.throwIfAborted();
  const AC = getAudioContextClass();
  const ctx = new AC();
  try {
    if (ctx.state === "suspended") await ctx.resume();
    abort?.throwIfAborted();
    const once = await encodeOnce(text, ctx.sampleRate, opts.volume ?? DEFAULT_VOLUME);
    abort?.throwIfAborted();
    const signal = repeatWithGaps(once, ctx.sampleRate, opts.repeat ?? 3);
    const buffer = ctx.createBuffer(1, signal.length, ctx.sampleRate);
    buffer.getChannelData(0).set(signal);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    const stop = () => source.stop();
    try {
      await new Promise<void>((resolve) => {
        source.onended = () => resolve();
        source.start();
        abort?.addEventListener("abort", stop, { once: true });
      });
      abort?.throwIfAborted();
    } finally {
      abort?.removeEventListener("abort", stop);
    }
  } finally {
    await ctx.close().catch(() => {});
  }
}

/** Aynı sesi 16 bit PCM mono .wav dosyası olarak verir (radyo veya kayıtla yayın için). */
export async function packetToWav(text: string, opts: { repeat?: number } = {}): Promise<Blob> {
  const rate = DEFAULT_SAMPLE_RATE;
  const once = await encodeOnce(text, rate, DEFAULT_VOLUME);
  // Baş ve sondaki sessizlik: oynatıcı ilk/son anı kırpmasın
  const signal = repeatWithGaps(once, rate, opts.repeat ?? 3, true);
  const dataSize = signal.length * 2;
  const view = new DataView(new ArrayBuffer(44 + dataSize));
  const writeTag = (offset: number, tag: string) => {
    for (let i = 0; i < 4; i++) view.setUint8(offset + i, tag.charCodeAt(i));
  };
  writeTag(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeTag(8, "WAVE");
  writeTag(12, "fmt ");
  view.setUint32(16, 16, true); // fmt bölümü boyu
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true); // bayt/sn
  view.setUint16(32, 2, true); // blok hizası
  view.setUint16(34, 16, true); // bit derinliği
  writeTag(36, "data");
  view.setUint32(40, dataSize, true);
  for (let i = 0; i < signal.length; i++) {
    const s = Math.max(-1, Math.min(1, signal[i]));
    view.setInt16(44 + i * 2, Math.round(s < 0 ? s * 0x8000 : s * 0x7fff), true);
  }
  return new Blob([view.buffer], { type: "audio/wav" });
}

/**
 * Mikrofonu açar, çözülen her paket metnini onText'e verir.
 * onLevel: her blokta ham RMS (0–1; konuşma tipik 0,01–0,2, çubuk için ~5 ile çarpılabilir).
 * Dönen fonksiyon dinlemeyi durdurur; iki kez çağrılması güvenlidir.
 * İzin reddinde getUserMedia hatası (NotAllowedError) olduğu gibi fırlatılır.
 */
export async function listen(
  onText: (text: string) => void,
  opts: { onLevel?: (rms0to1: number) => void; onError?: (e: Error) => void } = {},
): Promise<() => void> {
  if (!globalThis.navigator?.mediaDevices?.getUserMedia) {
    throw new Error("Bu cihazda mikrofon kullanılamıyor (https ya da APK gerekli).");
  }
  const ggwave = await loadGgwave();
  const AC = getAudioContextClass();
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  });

  let ctx: AudioContext | null = null;
  let decoder: ReturnType<typeof createDecoder> | null = null;
  let stopped = false;
  let source: MediaStreamAudioSourceNode | null = null;
  let processor: ScriptProcessorNode | null = null;

  const stop = () => {
    if (stopped) return;
    stopped = true;
    if (processor) {
      processor.onaudioprocess = null;
      processor.disconnect();
    }
    source?.disconnect();
    for (const track of stream.getTracks()) track.stop();
    ctx?.close().catch(() => {});
    decoder?.free();
  };

  try {
    ctx = new AC();
    if (ctx.state === "suspended") await ctx.resume();
    // Cihazın gerçek örnekleme hızı (Android'de 48000 ya da 44100); AudioContext'e hız zorlanmaz.
    // Çözücü bu hızdan 48 kHz'e kendisi çevirir (bkz. createResampler).
    decoder = createDecoder(ggwave, ctx.sampleRate);
    const activeDecoder = decoder;
    source = ctx.createMediaStreamSource(stream);
    processor = ctx.createScriptProcessor(MIC_BUFFER, 1, 1);
    processor.onaudioprocess = (e) => {
      e.outputBuffer.getChannelData(0).fill(0); // hoparlöre geri besleme olmasın
      if (stopped) return;
      const input = e.inputBuffer.getChannelData(0);
      if (opts.onLevel) {
        let sum = 0;
        for (let i = 0; i < input.length; i++) sum += input[i] * input[i];
        opts.onLevel(Math.min(1, Math.sqrt(sum / input.length)));
      }
      try {
        // getChannelData tamponu tarayıcı tarafından yeniden kullanılır; push hemen işler (WASM'a kopyalar)
        const text = activeDecoder.push(input);
        if (text !== null) onText(text);
      } catch (err) {
        opts.onError?.(err instanceof Error ? err : new Error(String(err)));
      }
    };
    source.connect(processor);
    // ScriptProcessor ancak hedefe bağlıysa çalışır; çıkış sessizdir (çıkış tamponu boş kalır)
    processor.connect(ctx.destination);
  } catch (err) {
    stop();
    throw err;
  }
  return stop;
}
