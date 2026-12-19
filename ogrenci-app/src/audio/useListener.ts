import { useCallback, useEffect, useRef, useState } from 'react'
import { listen } from '@shared/yanki/wave'

export type ListenerState = 'kapali' | 'isteniyor' | 'dinliyor' | 'hata'

/** Tarayıcı/WebView hatasını çocuğun yanındaki yetişkinin anlayacağı Türkçe metne çevirir. */
function toMessage(e: unknown): string {
  const name = e instanceof Error || e instanceof DOMException ? e.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError' || name === 'PermissionDeniedError')
    return 'Mikrofon izni verilmedi. Ayarlar → Uygulamalar → YANKI → İzinler'
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') return 'Mikrofon bulunamadı.'
  if (name === 'NotReadableError' || name === 'TrackStartError')
    return 'Mikrofon başka bir uygulama tarafından kullanılıyor. O uygulamayı kapatıp tekrar deneyin.'
  return e instanceof Error && e.message ? e.message : 'Dinleme başlatılamadı.'
}

/**
 * Mikrofondan ggwave paketlerini dinler. Çözülen her metin onText'e gelir (paket doğrulaması çağıranda).
 * level: ham RMS (0–1); çubuk için ~5 ile çarpıp 1'de kırpmak yeterli.
 * Bileşen kaldırılınca dinleme durur. StrictMode'da güvenli (çift mount/unmount).
 */
export function useListener(onText: (text: string) => void): {
  state: ListenerState
  level: number
  error: string
  start(): Promise<void>
  stop(): void
} {
  const [state, setState] = useState<ListenerState>('kapali')
  const [level, setLevel] = useState(0)
  const [error, setError] = useState('')

  // En güncel onText (eski kapanıştaki fonksiyon çağrılmasın)
  const onTextRef = useRef(onText)
  useEffect(() => {
    onTextRef.current = onText
  }, [onText])

  const stopRef = useRef<(() => void) | null>(null)
  // Her start/stop yeni bir oturum: yarıda kalan start eski oturuma aitse sonucunu kapatır
  const sessionRef = useRef(0)
  const mountedRef = useRef(false)

  const stop = useCallback(() => {
    sessionRef.current++
    stopRef.current?.()
    stopRef.current = null
    if (mountedRef.current) {
      setState('kapali')
      setLevel(0)
    }
  }, [])

  const start = useCallback(async () => {
    if (stopRef.current) return // zaten dinliyor
    const session = ++sessionRef.current
    setState('isteniyor')
    setError('')
    try {
      const stopFn = await listen((text) => onTextRef.current(text), {
        onLevel: (rms) => {
          if (sessionRef.current === session && mountedRef.current) setLevel(rms)
        },
        onError: (e) => {
          if (sessionRef.current === session && mountedRef.current) setError(toMessage(e))
        },
      })
      // Bu arada stop() çağrıldı ya da bileşen kaldırıldıysa mikrofonu hemen bırak
      if (sessionRef.current !== session || !mountedRef.current) {
        stopFn()
        return
      }
      stopRef.current = stopFn
      setState('dinliyor')
    } catch (e) {
      if (sessionRef.current !== session || !mountedRef.current) return
      setError(toMessage(e))
      setState('hata')
      setLevel(0)
    }
  }, [])

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      sessionRef.current++
      stopRef.current?.()
      stopRef.current = null
    }
  }, [])

  return { state, level, error, start, stop }
}
