/**
 * Programı telefondan telefona sesle paylaşma. Ortak sendPacket durdurulamadığı için burada
 * ortak encodeToSamples ile aynı ses üretilir, tekrarlar arasına aynı sessizlik (0,5 sn) konur ve
 * çalma her an durdurulabilir. Yalnızca verilen paket metni çalınır; öğrenci verisi yoktur.
 */
import { encodeToSamples } from '@shared/yanki/wave'

export const SHARE_REPEAT = 3
const GAP_SECONDS = 0.5

/** Paketi `repeat` kez, aralarda sessizlikle tek sinyale çevirir (testte gerçek ggwave ile çözülür). */
export async function buildShareSignal(text: string, sampleRate: number, repeat: number = SHARE_REPEAT): Promise<Float32Array> {
  const once = await encodeToSamples(text, sampleRate)
  const gap = Math.round(GAP_SECONDS * sampleRate)
  const count = Math.max(1, Math.floor(repeat))
  const out = new Float32Array(once.length * count + gap * (count - 1))
  for (let i = 0; i < count; i++) out.set(once, i * (once.length + gap))
  return out
}

/**
 * Çalmayı başlatır. Dönen `stop` çalmayı keser (iki kez çağrılabilir), `done` çalma bitince ya da
 * durdurulunca tamamlanır. Ses çalınamazsa `done` hata ile sonuçlanır.
 */
export function startShare(text: string, repeat: number = SHARE_REPEAT): { stop: () => void; done: Promise<void> } {
  let stopped = false
  let stopNow: () => void = () => {
    stopped = true
  }
  const done = (async () => {
    const g = globalThis as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }
    const AC = g.AudioContext ?? g.webkitAudioContext
    if (!AC) throw new Error('Bu cihaz ses çalmayı desteklemiyor.')
    const ctx = new AC()
    try {
      if (ctx.state === 'suspended') await ctx.resume()
      const signal = await buildShareSignal(text, ctx.sampleRate, repeat)
      if (stopped) return
      const buffer = ctx.createBuffer(1, signal.length, ctx.sampleRate)
      buffer.getChannelData(0).set(signal)
      const source = ctx.createBufferSource()
      source.buffer = buffer
      source.connect(ctx.destination)
      await new Promise<void>((resolve) => {
        source.onended = () => resolve()
        stopNow = () => {
          stopped = true
          try {
            source.stop()
          } catch {
            // zaten durmuş
          }
          resolve()
        }
        source.start()
      })
    } finally {
      await ctx.close().catch(() => {})
    }
  })()
  return { stop: () => stopNow(), done }
}
