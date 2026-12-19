import { speak } from '../audio/speak'

// 🔊 düğmesi: yalnızca basınca okur (soru açılınca otomatik okuma yok).
export function SpeakButton({ text, label = 'Sesli oku' }: { text: string; label?: string }) {
  return (
    <button type="button" className="speak-button" onClick={() => void speak(text)} aria-label={label} title={label}>
      🔊
    </button>
  )
}
