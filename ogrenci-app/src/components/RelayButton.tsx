import { useEffect, useRef, useState } from 'react'
import { sendPacket } from '@shared/yanki/wave'
import { stopSpeaking } from '../audio/speak'
import { Icon } from './Icon'
import './RelayButton.css'

type Props = { raw: string; channel: number }
type Status = 'idle' | 'sending' | 'done' | 'cancelled' | 'error'

const messages: Record<Status, string> = {
  idle: '',
  sending: 'Ses üç kez çalıyor. Telefonları yakın tut.',
  done: 'Yayın bitti. Diğer telefonda açılmadıysa tekrar aktarabilirsin.',
  cancelled: 'Yayını durdurdun.',
  error: 'Ses çalınamadı. Telefonun sesini kontrol edip tekrar dene.',
}

export function RelayButton({ raw, channel }: Props) {
  const [status, setStatus] = useState<Status>('idle')
  const active = useRef<AbortController | null>(null)

  useEffect(() => {
    const stopIfHidden = () => {
      if (document.hidden) active.current?.abort()
    }
    document.addEventListener('visibilitychange', stopIfHidden)
    return () => {
      document.removeEventListener('visibilitychange', stopIfHidden)
      active.current?.abort()
      active.current = null
    }
  }, [])

  async function transmit() {
    // İkinci dokunuş ekran yenilenmeden de gelebilir.
    if (active.current) return
    const controller = new AbortController()
    active.current = controller
    setStatus('sending')
    try {
      stopSpeaking()
      await sendPacket(raw, { repeat: 3, signal: controller.signal })
      if (!controller.signal.aborted) setStatus('done')
    } catch {
      if (!controller.signal.aborted) setStatus('error')
    } finally {
      if (active.current === controller) {
        active.current = null
        if (controller.signal.aborted) setStatus('cancelled')
      }
    }
  }

  const sending = status === 'sending'
  return (
    <section className="card stack relay" aria-label="Sesle aktar">
      <p className="muted small">
        Önce diğer telefonda <strong>Kanal {channel}</strong> seçilsin ve mikrofon düğmesine basılsın.
      </p>
      <button type="button" className="secondary" onClick={transmit} disabled={sending}>
        <Icon name={sending ? 'wave' : 'speaker'} />
        {sending ? 'Aktarılıyor…' : status === 'idle' ? 'Dersi sesle aktar' : 'Tekrar aktar'}
      </button>
      <p className="relay-status small" role="status" data-status={status}>{messages[status]}</p>
      {sending && (
        <button type="button" className="secondary" onClick={() => active.current?.abort()}>
          Yayını durdur
        </button>
      )}
    </section>
  )
}
