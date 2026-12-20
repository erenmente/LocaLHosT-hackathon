// Sesli okuma tercihi: telefonda ayrı bir anahtarda tutulur, ilerleme kaydına dokunmaz.
const KEY = 'yanki:sesli-okuma'

/** Soru ve ipucu ekrana gelince kendiliğinden okunsun mu? Varsayılan kapalı (sınıfta gürültü yapmasın). */
export function getAutoRead(): boolean {
  try {
    return globalThis.localStorage?.getItem(KEY) === 'acik'
  } catch {
    return false
  }
}

export function setAutoRead(on: boolean): void {
  try {
    globalThis.localStorage?.setItem(KEY, on ? 'acik' : 'kapali')
  } catch {
    // Kaydedilemezse bu oturumda varsayılan geçerli kalır
  }
}
