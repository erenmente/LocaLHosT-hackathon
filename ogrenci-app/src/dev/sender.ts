// Geliştirme test vericisi (gonder.html). APK derlemesine girmez; KT0 testinde laptoptan paket çalmak için.
import { encodePacket, TEMPLATES } from '@shared/yanki/protocol'
import { buildDailyPlan, type Question } from '@shared/yanki/seed'
import { encodeToSamples, packetToWav, sendPacket } from '@shared/yanki/wave'
import { ICONS, mountIcons } from './icons'

mountIcons()

const SAMPLE_RATE = 48000
const GAP_SECONDS = 0.5 // wave.ts'teki tekrarlar arası sessizlik
const SUBJECT_LABEL: Record<Question['subject'], string> = { mat: 'Matematik', turkce: 'Türkçe', fen: 'Fen' }

const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!
const form = $<HTMLFormElement>('#form')
const packetEl = $('#packet')
const packetError = $('#packetError')
const validEl = $('#valid')
const paramsEl = $('#params')
const canvas = $<HTMLCanvasElement>('#wave')
const metaEl = $('#meta')
const playBtn = $<HTMLButtonElement>('#play')
const playLabel = $('#playLabel')
const bar = $('#bar')
const statusEl = $('#status')
const wavBtn = $<HTMLButtonElement>('#wav')
const previewEl = $('#preview')
const qcountEl = $('#qcount')
const logEl = $('#log')

type Preset = { mat: number; turkce: number; fen: number; zorluk: number; odak: number; tohum: number; gun: number }
const PRESETS: Record<string, Preset> = {
  demo: { mat: 10, turkce: 5, fen: 5, zorluk: 2, odak: 3, tohum: 22347, gun: 12 }, // ilk soru 35 + 27
  kisa: { mat: 2, turkce: 1, fen: 1, zorluk: 1, odak: 1, tohum: 101, gun: 1 },
  mat: { mat: 10, turkce: 0, fen: 0, zorluk: 2, odak: 1, tohum: 4242, gun: 5 },
}

function field(name: string): HTMLInputElement {
  return form.elements.namedItem(name) as HTMLInputElement
}

function num(name: string): number {
  const el = form.elements.namedItem(name)
  // Radyo grupları RadioNodeList olarak gelir
  return Number(el instanceof RadioNodeList ? el.value : (el as HTMLInputElement).value)
}

function setValue(name: string, value: number) {
  const el = form.elements.namedItem(name)
  if (el instanceof RadioNodeList) el.value = String(value)
  else (el as HTMLInputElement).value = String(value)
}

function currentParams(): number[] {
  return [1, 4, num('gun'), num('zorluk'), num('mat'), num('turkce'), num('fen'), num('odak'), num('tohum')]
}

/** Formdaki değerlerden paketi üretir; geçersizse null. */
function currentPacket(): string | null {
  try {
    return encodePacket({ channel: num('channel'), seq: num('seq'), template: 'G', params: currentParams() })
  } catch (e) {
    packetError.textContent = e instanceof Error ? e.message : String(e)
    return null
  }
}

// --- Görünüm ---

let renderToken = 0

async function render() {
  const raw = currentPacket()
  const ok = raw !== null
  packetError.hidden = ok
  validEl.textContent = ok ? 'Geçerli' : 'Geçersiz'
  validEl.className = `badge ${ok ? 'ok' : 'bad'}`
  playBtn.disabled = !ok || playing
  wavBtn.disabled = !ok || playing
  packetEl.textContent = raw ?? '—'
  $<HTMLOutputElement>('#volumeOut').value = field('volume').value

  const names = TEMPLATES.G.params.map((p) => p.name)
  const values = currentParams()
  paramsEl.replaceChildren(
    ...[['kanal', num('channel')], ['paket', num('seq')], ...names.map((n, i) => [n, values[i]])].map(([k, v]) => {
      const li = document.createElement('li')
      li.append(`${k} `)
      const b = document.createElement('b')
      b.textContent = String(v)
      li.append(b)
      return li
    }),
  )

  if (!raw) {
    previewEl.replaceChildren()
    qcountEl.textContent = ''
    metaEl.textContent = ''
    drawWave(null)
    return
  }

  renderPreview()
  const token = ++renderToken
  const samples = await encodeToSamples(raw, SAMPLE_RATE)
  if (token !== renderToken) return // bu arada form değişti
  drawWave(samples)
  const once = samples.length / SAMPLE_RATE
  const repeat = num('repeat')
  metaEl.textContent = `${raw.length} karakter · tek çalış ${once.toFixed(2)} sn · ${repeat} tekrarla ≈ ${totalSeconds(once, repeat).toFixed(1)} sn`
}

function totalSeconds(once: number, repeat: number): number {
  return repeat * once + (repeat - 1) * GAP_SECONDS
}

function renderPreview() {
  const decoded = { channel: num('channel'), seq: num('seq'), template: 'G' as const, params: currentParams() }
  const questions = buildDailyPlan(decoded, {})
  qcountEl.textContent = `${questions.length} soru · yeni öğrenci profiliyle`
  previewEl.replaceChildren(
    ...questions.map((q, i) => {
      const li = document.createElement('li')
      li.className = q.subject
      const n = document.createElement('span')
      n.className = 'n'
      n.textContent = String(i + 1)
      const text = document.createElement('span')
      text.className = 'q'
      text.textContent = q.text
      text.title = `${SUBJECT_LABEL[q.subject]} · ${q.skill}\n${q.text}`
      const ans = document.createElement('span')
      ans.className = 'a'
      ans.textContent = `= ${q.answer}`
      ans.title = q.answer
      li.append(n, text, ans)
      return li
    }),
  )
}

function drawWave(samples: Float32Array | null) {
  const dpr = window.devicePixelRatio || 1
  const width = canvas.clientWidth
  const height = canvas.clientHeight
  canvas.width = width * dpr
  canvas.height = height * dpr
  const g = canvas.getContext('2d')!
  g.scale(dpr, dpr)
  g.clearRect(0, 0, width, height)
  if (!samples) return
  const mid = height / 2
  const step = Math.max(1, Math.floor(samples.length / width))
  g.fillStyle = '#0f766e'
  for (let x = 0; x < width; x++) {
    let peak = 0
    for (let i = x * step; i < (x + 1) * step && i < samples.length; i++) peak = Math.max(peak, Math.abs(samples[i]))
    const h = Math.max(1, peak * 2 * (mid - 4))
    g.fillRect(x, mid - h / 2, 1, h)
  }
}

// --- Yayın ---

let playing = false

function setStatus(text: string, isError = false) {
  statusEl.textContent = text
  statusEl.classList.toggle('error', isError)
}

function addLog(raw: string, note: string) {
  if (logEl.querySelector('.muted')) logEl.replaceChildren()
  const li = document.createElement('li')
  const time = document.createElement('span')
  time.className = 'muted'
  time.textContent = `${new Date().toLocaleTimeString('tr-TR')} · ${note}`
  const code = document.createElement('code')
  code.textContent = raw
  li.append(code, time)
  logEl.prepend(li)
}

playBtn.addEventListener('click', async () => {
  const raw = currentPacket()
  if (!raw || playing) return
  const repeat = num('repeat')
  const once = (await encodeToSamples(raw, SAMPLE_RATE)).length / SAMPLE_RATE
  const total = totalSeconds(once, repeat)

  playing = true
  playBtn.classList.add('playing')
  playLabel.textContent = 'Çalınıyor…'
  $('#playIcon').innerHTML = ICONS.stop
  void render()
  const started = performance.now()
  let frame = 0
  const tick = () => {
    const t = (performance.now() - started) / 1000
    bar.style.width = `${Math.min(100, (t / total) * 100)}%`
    const left = Math.max(0, total - t)
    setStatus(`Çalınıyor · ${repeat} tekrar · kalan ${left.toFixed(1)} sn`)
    frame = requestAnimationFrame(tick)
  }
  tick()
  try {
    await sendPacket(raw, { repeat, volume: num('volume') })
    const took = ((performance.now() - started) / 1000).toFixed(1)
    setStatus(`Bitti (${took} sn). Telefonda "Günlük plan" ekranı açıldı mı?`)
    addLog(raw, `${repeat}× çalındı`)
  } catch (e) {
    setStatus(`Çalınamadı: ${e instanceof Error ? e.message : String(e)}`, true)
  } finally {
    cancelAnimationFrame(frame)
    bar.style.width = '0'
    playing = false
    playBtn.classList.remove('playing')
    playLabel.textContent = 'Yayını çal'
    $('#playIcon').innerHTML = ICONS.play
    void render()
  }
})

wavBtn.addEventListener('click', async () => {
  const raw = currentPacket()
  if (!raw) return
  setStatus('.wav hazırlanıyor…')
  try {
    const blob = await packetToWav(raw, { repeat: num('repeat') })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `yanki-kanal${num('channel')}-gun${num('gun')}.wav`
    a.click()
    URL.revokeObjectURL(a.href)
    setStatus(`${a.download} indirildi (${(blob.size / 1024).toFixed(0)} KB). WhatsApp'tan sesli mesaj olarak da denenebilir.`)
    addLog(raw, '.wav indirildi')
  } catch (e) {
    setStatus(`Hazırlanamadı: ${e instanceof Error ? e.message : String(e)}`, true)
  }
})

// --- Kontroller ---

$('#copy').addEventListener('click', async () => {
  const raw = currentPacket()
  if (!raw) return
  await navigator.clipboard.writeText(raw)
  setStatus('Paket kopyalandı. Telefonda "Paketi elle gir" kutusuna yapıştırılabilir.')
})

$('#dice').addEventListener('click', () => {
  setValue('tohum', Math.floor(Math.random() * 65536))
  void render()
})

$('#checklist').addEventListener('click', () => {
  const steps = $('#steps')
  steps.hidden = !steps.hidden
})

$('#clearLog').addEventListener('click', () => {
  logEl.innerHTML = '<li class="muted">Henüz yayın yok.</li>'
})

document.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach((btn) =>
  btn.addEventListener('click', () => {
    const key = btn.dataset.preset!
    const p: Preset =
      PRESETS[key] ?? {
        mat: 1 + Math.floor(Math.random() * 10),
        turkce: Math.floor(Math.random() * 6),
        fen: Math.floor(Math.random() * 6),
        zorluk: 1 + Math.floor(Math.random() * 3),
        odak: Math.floor(Math.random() * 5),
        tohum: Math.floor(Math.random() * 65536),
        gun: 1 + Math.floor(Math.random() * 30),
      }
    for (const [k, v] of Object.entries(p)) setValue(k, v)
    setValue('seq', (num('seq') + 1) % 256) // yeni paket: telefon "zaten aldın" demesin
    void render()
  }),
)

form.addEventListener('input', () => void render())
window.addEventListener('resize', () => void render())
void render()
