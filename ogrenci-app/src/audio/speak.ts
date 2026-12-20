import { Capacitor } from '@capacitor/core'
import { TextToSpeech } from '@capacitor-community/text-to-speech'

// A8 sesli yönerge. APK'da Android'in kendi TTS motoru (internetsiz), tarayıcıda speechSynthesis.
// İkisi de yoksa ya da hata verirse sessizce geçer: ses yalnızca yardımcı, akışı asla durdurmaz.

const LANG = 'tr-TR'
const RATE = 0.9

/** "35 + 27 = ?" gibi metinleri Türkçe okunacak hâle getirir. */
export function toSpeech(text: string): string {
  return text
    .replace(/(\d)\s*\+\s*(?=\d)/g, '$1 artı ')
    .replace(/(\d)\s*[-−–]\s*(?=\d)/g, '$1 eksi ')
    .replace(/(\d)\s*[×xX*]\s*(?=\d)/g, '$1 çarpı ')
    .replace(/(\d)\s*[÷:/]\s*(?=\d)/g, '$1 bölü ')
    .replace(/=\s*\?/g, ' kaçtır?')
    .replace(/_{2,}|…{1,}|\.{3,}/g, ' boşluk ')
}

// Her okuma isteğine sıra numarası: hızlı art arda basışta yalnızca son istek okunur.
let lastRequest = 0

export async function speak(text: string): Promise<void> {
  const spoken = toSpeech(text)
  const request = ++lastRequest

  if (Capacitor.isNativePlatform()) {
    // APK'da yalnızca Android TTS kullanılır. WebView'in speechSynthesis'i dil ayarını yok sayıp
    // telefonun varsayılan (çoğu zaman İngilizce) sesiyle okuyor; bu yüzden ona asla geçmiyoruz.
    try {
      await TextToSpeech.stop()
    } catch {
      // yok say
    }
    if (request !== lastRequest) return
    // speak() okuma bitince çözülür. Okuma ikinci basışla kesilince hata dönebilir: bu normal,
    // sessizce geçilir (eskiden burada tarayıcı sesine düşüp İngilizce okuyordu).
    TextToSpeech.speak({ text: spoken, lang: LANG, rate: RATE }).catch(() => {})
    return
  }

  try {
    const synth = window.speechSynthesis
    if (!synth) return
    synth.cancel()
    const utterance = new SpeechSynthesisUtterance(spoken)
    utterance.lang = LANG
    utterance.rate = RATE
    const voice = synth.getVoices().find((v) => v.lang.toLowerCase().replace('_', '-').startsWith('tr'))
    if (voice) utterance.voice = voice
    synth.speak(utterance)
  } catch {
    // Ses yok: sessizce geç
  }
}

export function stopSpeaking(): void {
  lastRequest++
  if (Capacitor.isNativePlatform()) {
    void TextToSpeech.stop().catch(() => {})
    return
  }
  try {
    window.speechSynthesis?.cancel()
  } catch {
    // yok say
  }
}
