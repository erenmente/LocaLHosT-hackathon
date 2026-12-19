import { useEffect, useRef, useState } from 'react'
import { decodePacket, TEMPLATES, type DecodeResult } from '@shared/yanki/protocol'

type MicState = 'kapali' | 'isteniyor' | 'acik' | 'reddedildi'

// A1 iskelet ekranı: mikrofon izni testi + paketi elle çözme.
// ggwave dinleme A2'de (shared/yanki/wave.ts) buraya bağlanacak.
export default function App() {
  const [mic, setMic] = useState<MicState>('kapali')
  const [micError, setMicError] = useState('')
  const [level, setLevel] = useState(0)
  const stopRef = useRef<(() => void) | null>(null)

  const [raw, setRaw] = useState('')
  const [result, setResult] = useState<DecodeResult | null>(null)

  useEffect(() => () => stopRef.current?.(), [])

  async function startMic() {
    setMic('isteniyor')
    setMicError('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      })
      const ctx = new AudioContext()
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 1024
      ctx.createMediaStreamSource(stream).connect(analyser)
      const buf = new Float32Array(analyser.fftSize)
      let frame = 0
      const tick = () => {
        analyser.getFloatTimeDomainData(buf)
        let sum = 0
        for (const v of buf) sum += v * v
        setLevel(Math.min(1, Math.sqrt(sum / buf.length) * 5))
        frame = requestAnimationFrame(tick)
      }
      tick()
      stopRef.current = () => {
        cancelAnimationFrame(frame)
        stream.getTracks().forEach((t) => t.stop())
        void ctx.close()
        setLevel(0)
        setMic('kapali')
      }
      setMic('acik')
    } catch (e) {
      setMic('reddedildi')
      setMicError(e instanceof Error ? e.message : String(e))
    }
  }

  function stopMic() {
    stopRef.current?.()
    stopRef.current = null
  }

  return (
    <main className="app">
      <header>
        <h1>YANKI</h1>
        <p className="muted">Sesle gelen günlük ders planı</p>
      </header>

      <section className="card">
        <h2>1. Mikrofon</h2>
        {mic === 'acik' ? (
          <>
            <div className="meter" aria-label="Ses seviyesi">
              <div style={{ width: `${Math.round(level * 100)}%` }} />
            </div>
            <p className="muted">Mikrofon açık. Konuşunca çubuk hareket etmeli.</p>
            <button onClick={stopMic}>Durdur</button>
          </>
        ) : (
          <button onClick={startMic} disabled={mic === 'isteniyor'}>
            {mic === 'isteniyor' ? 'İzin bekleniyor…' : 'Mikrofonu aç'}
          </button>
        )}
        {mic === 'reddedildi' && (
          <p className="error">Mikrofon açılamadı: {micError}. Ayarlar → Uygulamalar → YANKI → İzinler'den mikrofona izin verin.</p>
        )}
      </section>

      <section className="card">
        <h2>2. Paketi elle gir</h2>
        <p className="muted">Ses çalışmazsa öğretmenin ekranındaki paketi buraya yazın.</p>
        <input
          value={raw}
          onChange={(e) => setRaw(e.target.value)}
          placeholder="Y1|7|1|G|1,4,12,2,10,5,5,3,8492|47"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
        />
        <button onClick={() => setResult(decodePacket(raw))} disabled={!raw.trim()}>
          Çöz
        </button>
        {result &&
          (result.ok ? (
            <div className="ok">
              <strong>{TEMPLATES[result.packet.template].label}</strong> · kanal {result.packet.channel} · paket{' '}
              {result.packet.seq}
              <ul>
                {TEMPLATES[result.packet.template].params.map((p, i) => (
                  <li key={p.name}>
                    {p.name}: {result.packet.params[i]}
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="error">{result.message}</p>
          ))}
      </section>
    </main>
  )
}
