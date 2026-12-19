import { speak } from '../audio/speak'
import { Icon } from './Icon'

// Sesli okuma düğmesi: yalnızca basınca okur (soru açılınca otomatik okuma yok).
export function SpeakButton({ text, label = 'Sesli oku' }: { text: string; label?: string }) {
  return (
    <button type="button" className="speak-button" onClick={() => void speak(text)} aria-label={label} title={label}>
      <Icon name="speaker" />
    </button>
  )
}
