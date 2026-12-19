// Geliştirme test vericisi (gonder.html). APK derlemesine girmez; KT0 testinde laptoptan paket çalmak için.
import { encodePacket } from '@shared/yanki/protocol'
import { packetToWav, sendPacket } from '@shared/yanki/wave'

const form = document.querySelector<HTMLFormElement>('#form')!
const packetEl = document.querySelector<HTMLElement>('#packet')!
const statusEl = document.querySelector<HTMLElement>('#status')!
const playBtn = document.querySelector<HTMLButtonElement>('#play')!
const wavBtn = document.querySelector<HTMLButtonElement>('#wav')!

function num(name: string): number {
  return Number((form.elements.namedItem(name) as HTMLInputElement).value)
}

/** Formdaki değerlerden paketi üretir; geçersizse hata metnini gösterir ve null döner. */
function currentPacket(): string | null {
  try {
    const raw = encodePacket({
      channel: num('channel'),
      seq: num('seq'),
      template: 'G',
      params: [1, 4, num('gun'), num('zorluk'), num('mat'), num('turkce'), num('fen'), num('odak'), num('tohum')],
    })
    packetEl.textContent = raw
    packetEl.classList.remove('error')
    return raw
  } catch (e) {
    packetEl.textContent = e instanceof Error ? e.message : String(e)
    packetEl.classList.add('error')
    return null
  }
}

function setBusy(busy: boolean, text: string) {
  playBtn.disabled = busy
  wavBtn.disabled = busy
  statusEl.textContent = text
}

form.addEventListener('input', currentPacket)
currentPacket()

playBtn.addEventListener('click', async () => {
  const raw = currentPacket()
  if (!raw) return
  const repeat = num('repeat')
  setBusy(true, `Çalınıyor (${repeat} kez)… Telefon "Dinleniyor" ekranında, hoparlöre ~1 m yakın olsun.`)
  const started = performance.now()
  try {
    await sendPacket(raw, { repeat })
    setBusy(false, `Bitti (${((performance.now() - started) / 1000).toFixed(1)} sn).`)
  } catch (e) {
    setBusy(false, `Çalınamadı: ${e instanceof Error ? e.message : String(e)}`)
  }
})

wavBtn.addEventListener('click', async () => {
  const raw = currentPacket()
  if (!raw) return
  setBusy(true, '.wav hazırlanıyor…')
  try {
    const blob = await packetToWav(raw, { repeat: num('repeat') })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `yanki-kanal${num('channel')}-gun${num('gun')}.wav`
    a.click()
    URL.revokeObjectURL(a.href)
    setBusy(false, `${a.download} indirildi (${(blob.size / 1024).toFixed(0)} KB).`)
  } catch (e) {
    setBusy(false, `Hazırlanamadı: ${e instanceof Error ? e.message : String(e)}`)
  }
})
