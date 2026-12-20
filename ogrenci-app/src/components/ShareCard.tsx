import { useEffect, useRef, useState } from 'react'
import { startShare, SHARE_REPEAT } from '../audio/share'
import { stopSpeaking } from '../audio/speak'
import { Icon } from './Icon'

type Props = {
  /** Cihaza gelen orijinal yayın paketi (G, T, D veya W). Yoksa kart görünmez. */
  raw: string | null
  channel: number
  title: string
  /** Neyin gidip neyin gitmediğini anlatan cümle */
  what: string
  doneMessage: string
}

/**
 * Alınan paketi telefondan telefona sesle aktarır: yalnızca butona basınca, 3 tekrar, durdurulabilir.
 * Tüm paket türleri (G, T, D, W) aynı kartı ve aynı ses motorunu (audio/share) kullanır.
 */
export function ShareCard({ raw, channel, title, what, doneMessage }: Props) {
  const [playing, setPlaying] = useState(false)
  const [message, setMessage] = useState('')
  const stopRef = useRef<(() => void) | null>(null)

  // Ekrandan çıkınca ya da uygulama arka plana geçince yayın durur
  useEffect(() => {
    const stopIfHidden = () => {
      if (document.hidden) stop()
    }
    document.addEventListener('visibilitychange', stopIfHidden)
    return () => {
      document.removeEventListener('visibilitychange', stopIfHidden)
      stopRef.current?.()
    }
  }, [])

  function start() {
    if (!raw || stopRef.current) return
    stopSpeaking()
    setMessage('')
    setPlaying(true)
    const share = startShare(raw, SHARE_REPEAT)
    stopRef.current = share.stop
    share.done
      .then(() => setMessage(stopRef.current ? doneMessage : 'Yayın durduruldu.'))
      .catch(() => setMessage('Ses çalınamadı. Telefonun sesini açıp tekrar dene.'))
      .finally(() => {
        stopRef.current = null
        setPlaying(false)
      })
  }

  function stop() {
    const s = stopRef.current
    stopRef.current = null
    s?.()
  }

  if (!raw) return null
  return (
    <section className="card stack">
      <h2 className="with-icon">
        <Icon name="speaker" /> {title}
      </h2>
      <p className="muted small">
        Arkadaşının telefonu Kanal {channel}'de dinlerken bas. {what}
      </p>
      {playing ? (
        <>
          <p className="status">Yayın yapılıyor ({SHARE_REPEAT} kez)… Telefonları yakın tut.</p>
          <button type="button" className="danger" onClick={stop}>
            Yayını durdur
          </button>
        </>
      ) : (
        <button type="button" onClick={start}>
          <Icon name="speaker" /> {title}
        </button>
      )}
      {message && <p className="muted">{message}</p>}
    </section>
  )
}
