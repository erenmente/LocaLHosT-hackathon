import { useState, type FormEvent } from 'react'
import { useListener } from '../audio/useListener'
import { Icon } from '../components/Icon'

export type PacketSource = 'ses' | 'elle'

/** App paketi değerlendirir: kabul edilirse dinleme durur ve plan ekranına geçilir. */
export type PacketOutcome = { kind: 'kabul' } | { kind: 'yoksay' | 'hata'; message: string }

type Props = {
  channel: number
  notice: string
  onPacket: (raw: string, source: PacketSource) => PacketOutcome
  /** Yarım kalan plan varsa "Plana dön" düğmesi gösterilir (oturum silinmez). */
  onBackToPlan?: () => void
}

export function ListenScreen({ channel, notice, onPacket, onBackToPlan }: Props) {
  const [status, setStatus] = useState<{ text: string; error: boolean } | null>(null)
  const [manual, setManual] = useState('')
  const [manualResult, setManualResult] = useState('')

  // useListener en güncel geri çağırmayı kullanır ve ekrandan çıkınca mikrofonu kendisi kapatır
  const listener = useListener((text) => {
    const outcome = onPacket(text, 'ses')
    // Kabulde App plan ekranına geçer, bu ekran kalkar ve useListener mikrofonu kapatır
    if (outcome.kind === 'kabul') return
    // Hata da gelse dinleme sürer: öğretmen yayını birkaç kez çalar
    if (outcome.message) setStatus({ text: outcome.message, error: outcome.kind === 'hata' })
  })
  // Ham RMS küçük; çubuk için büyütülür
  const meter = Math.round(Math.min(1, listener.level * 5) * 100)


  function submitManual(e: FormEvent) {
    e.preventDefault()
    const outcome = onPacket(manual, 'elle')
    if (outcome.kind === 'kabul') {
      listener.stop()
      return
    }
    setManualResult(outcome.message)
  }

  const listening = listener.state === 'dinliyor'

  return (
    <>
      {notice && <p className="banner banner-info">{notice}</p>}

      {onBackToPlan && (
        <button type="button" className="secondary" onClick={onBackToPlan}>
          <Icon name="back" /> Plana dön (yarım kalan plan)
        </button>
      )}

      <section className="card stack center">
        <h2>Günlük planını dinle</h2>
        <p className="muted">
          Öğretmenin yayın yapınca telefonu hoparlöre yaklaştır. Kanalın: <strong>{channel}</strong>
        </p>

        {listening ? (
          <>
            <div className="listen-pulse">
              <Icon name="wave" />
            </div>
            <div className="meter" role="meter" aria-label="Ses seviyesi" aria-valuemin={0} aria-valuemax={100}
              aria-valuenow={meter}>
              <div style={{ width: `${meter}%` }} />
            </div>
            <p className="status">Dinleniyor… Ses gelince çubuk hareket eder.</p>
            <button type="button" className="secondary" onClick={() => listener.stop()}>
              Dinlemeyi durdur
            </button>
          </>
        ) : (
          <button
            type="button"
            className="listen-button"
            onClick={() => {
              setStatus(null)
              void listener.start()
            }}
            disabled={listener.state === 'isteniyor'}
          >
            <span>
              <Icon name="mic" />
            </span>
            {listener.state === 'isteniyor' ? 'Mikrofon izni bekleniyor…' : 'Dinlemeye başla'}
          </button>
        )}

        {/* useListener hataları hep Türkçe tam cümle; dinleme sürerken gelen çözme hatası da gösterilir */}
        {listener.error && listener.state !== 'kapali' && (
          <p className="error">
            {listener.error}
            {listener.state === 'hata' ? ' Sonra tekrar dene.' : ''}
          </p>
        )}
        {status && <p className={status.error ? 'error' : 'muted'}>{status.text}</p>}
      </section>

      <details className="card manual">
        <summary>Paketi elle gir</summary>
        <p className="muted small">Ses gelmezse öğretmenin ekranındaki paketi buraya yaz.</p>
        <form onSubmit={submitManual} className="stack">
          <input
            className="mono-input"
            value={manual}
            onChange={(e) => {
              setManual(e.target.value)
              setManualResult('')
            }}
            placeholder="Y1|7|1|G|1,4,12,2,10,5,5,3,8492|47"
            autoCapitalize="characters"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            aria-label="Paket"
          />
          <button type="submit" disabled={!manual.trim()}>
            Planı aç
          </button>
          {manualResult && <p className="error">{manualResult}</p>}
        </form>
      </details>
    </>
  )
}
