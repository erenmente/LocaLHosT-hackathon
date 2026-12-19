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

export async function speak(text: string): Promise<void> {
  const spoken = toSpeech(text)
  if (Capacitor.isNativePlatform()) {
    try {
      await TextToSpeech.stop()
      await TextToSpeech.speak({ text: spoken, lang: LANG, rate: RATE })
      return
    } catch {
      // Eklenti yoksa ya da Türkçe ses yüklü değilse tarayıcı sesini dene
    }
  }
  try {
    const synth = window.speechSynthesis
    if (!synth) return
    synth.cancel()
    const utterance = new SpeechSynthesisUtterance(spoken)
    utterance.lang = LANG
    utterance.rate = RATE
    const voice = synth.getVoices().find((v) => v.lang.toLowerCase().startsWith('tr'))
    if (voice) utterance.voice = voice
    synth.speak(utterance)
  } catch {
    // Ses yok: sessizce geç
  }
}

export function stopSpeaking(): void {
  if (Capacitor.isNativePlatform()) void TextToSpeech.stop().catch(() => {})
  try {
    window.speechSynthesis?.cancel()
  } catch {
    // yok say
  }
}
