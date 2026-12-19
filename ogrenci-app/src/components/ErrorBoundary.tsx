import { Component, type ErrorInfo, type ReactNode } from 'react'
import { loadState, resetState, saveState } from '../state/storage'
import { Icon } from './Icon'

type State = { failed: boolean }

/** Kaydı sıfırlar ama kanal numarasını korur, sonra uygulamayı yeniden açar. */
function resetAndReload() {
  let channel: number | null = null
  try {
    channel = loadState().channel
  } catch {
    // kayıt okunamıyorsa kanal da sıfırlanır
  }
  resetState()
  if (channel !== null) saveState({ ...loadState(), channel })
  location.reload()
}

// Beklenmeyen bir hata beyaz ekran bırakmasın: tek büyük düğmeyle kayıt sıfırlanıp uygulama yeniden açılır.
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { failed: false }

  static getDerivedStateFromError(): State {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('YANKI hata', error, info.componentStack)
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="app">
        <section className="card stack center">
          <p className="hero-icon">
            <Icon name="tool" />
          </p>
          <h2>Bir sorun oldu</h2>
          <p>Uygulamayı yeniden başlatalım. Kanal numaran korunur, bugünkü plan silinir.</p>
          <button type="button" className="big" onClick={resetAndReload}>
            Yeniden başlat
          </button>
        </section>
      </main>
    )
  }
}
