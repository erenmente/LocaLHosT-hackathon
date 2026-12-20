import { useEffect } from 'react'
import { speak } from '../audio/speak'
import { getAutoRead } from '../audio/prefs'
import { Icon } from './Icon'

type Props = {
  text: string
  label?: string
  /** wide: yazılı, tam genişlik büyük düğme (soru ve ipucu için). Varsayılan: yuvarlak ikon. */
  wide?: boolean
  /** Ayarlarda "otomatik oku" açıksa düğme ekrana gelince metni bir kez okur. */
  auto?: boolean
}

// Sesli okuma düğmesi: internetsiz, cihazın Türkçe sesiyle okur.
export function SpeakButton({ text, label = 'Sesli oku', wide = false, auto = false }: Props) {
  useEffect(() => {
    if (auto && getAutoRead()) void speak(text)
    // Yalnızca ekrana gelişte okunur; metin değişirse üst bileşen key ile yeniden kurar
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (wide) {
    return (
      <button type="button" className="speak-wide" onClick={() => void speak(text)}>
        <Icon name="speaker" /> {label}
      </button>
    )
  }
  return (
    <button type="button" className="speak-button" onClick={() => void speak(text)} aria-label={label} title={label}>
      <Icon name="speaker" />
    </button>
  )
}
