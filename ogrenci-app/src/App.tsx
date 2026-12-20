import { useRef, useState } from 'react'
import { decodePacket } from '@shared/yanki/protocol'
import { buildLesson } from '@shared/yanki/seed'
import { readTopic, type Topic } from '@shared/yanki/topics'
import { TopicScreen } from './screens/TopicScreen'
import { answer, continueAfterHint, startSession } from './state/session'
import { loadState, resetState, saveState, type SavedState } from './state/storage'
import { nextOfflinePacket, todayKey } from './state/calendar'
import { LIBRARY_VERSION, relayPacket, relayTopicPacket } from './state/relay'
import { RelayButton } from './components/RelayButton'
import { DEMO_PROFILES } from './state/profiles'
import { stopSpeaking } from './audio/speak'
import { Header } from './components/Header'
import { ChannelScreen } from './screens/ChannelScreen'
import { ListenScreen, type PacketOutcome, type PacketSource } from './screens/ListenScreen'
import { PlanScreen } from './screens/PlanScreen'
import { QuestionScreen, type Feedback } from './screens/QuestionScreen'
import { DoneScreen } from './screens/DoneScreen'
import { SettingsScreen } from './screens/SettingsScreen'

type View = 'kanal' | 'dinle' | 'plan' | 'ders' | 'bitti' | 'konu'

type Boot = { saved: SavedState; view: View; notice: string }

// Açılış: yarım plan varsa sürdür (A6); yoksa ve yayın gelmediyse çevrimdışı takvimle günü aç (A7).
function boot(): Boot {
  const saved = loadState()
  if (saved.channel === null) return { saved, view: 'kanal', notice: '' }

  const session = saved.session
  if (session && session.phase !== 'bitti') {
    const started = session.index > 0 || session.results.length > 0
    return { saved, view: started ? 'ders' : 'plan', notice: started ? 'Kaldığın yerden devam ediyorsun.' : '' }
  }

  const today = todayKey()
  if (saved.lastPacketRaw && saved.lastPacketDate) {
    const next = nextOfflinePacket(saved.lastPacketRaw, saved.lastPacketDate, today)
    if (next) {
      const offline = startSession(next.packet, next.raw, saved.progress, null, saved.levels)
      if (offline.questions.length > 0) {
        const updated: SavedState = { ...saved, session: offline, lastPacketRaw: next.raw, lastPacketDate: today }
        saveState(updated)
        return { saved: updated, view: 'plan', notice: 'Bugün yayın gelmedi, planını hazırladım.' }
      }
    }
  }

  // Bugünkü plan bitmişse özeti göster, değilse yayını bekle
  const doneToday = session?.phase === 'bitti' && saved.lastPacketDate === today
  return { saved, view: doneToday ? 'bitti' : 'dinle', notice: '' }
}

export default function App() {
  const [initial] = useState(boot)
  const [saved, setSaved] = useState<SavedState>(initial.saved)
  const [view, setView] = useState<View>(initial.view)
  const [notice, setNotice] = useState(initial.notice)
  const [feedback, setFeedback] = useState<Feedback>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  // D paketiyle açılan konu anlatımı: kaydedilmez, oturum ve ilerleme değişmez
  const [topic, setTopic] = useState<Topic | null>(null)
  // Konunun alındığı özgün paket metni: "Dersi sesle aktar" yalnızca bunu yayınlar
  const [topicRaw, setTopicRaw] = useState<string | null>(null)

  // Aynı anda gelen iki olay (öğretmen paketi 3 kez çalar) eski state görmesin diye en güncel kayıt ref'te
  const savedRef = useRef(saved)

  function update(next: SavedState) {
    savedRef.current = next
    setSaved(next)
    saveState(next)
  }

  function handlePacket(raw: string, source: PacketSource): PacketOutcome {
    const text = raw.trim()
    const current = savedRef.current
    const decoded = decodePacket(text)
    if (!decoded.ok) {
      // Elle girişte "tekrar dinleniyor" yanıltıcı olur
      const typo = source === 'elle' && (decoded.reason === 'saglama' || decoded.reason === 'bicim')
      return { kind: 'hata', message: typo ? 'Paket eksik ya da hatalı yazılmış. Kontrol edip tekrar yaz.' : decoded.message }
    }

    const packet = decoded.packet
    if (packet.channel !== current.channel) {
      return {
        kind: 'yoksay',
        message: `Kanal ${packet.channel} yayını duyuldu. Senin kanalın ${current.channel}, beklemeye devam.`,
      }
    }
    // Ses için de mesaj: kayıttan tekrar çalınca telefon sessizce yok saymasın, çocuk/öğretmen nedenini görsün
    if (current.seenPackets.includes(text)) return { kind: 'yoksay', message: 'Bu planı zaten aldın.' }
    // D paketi: yalnızca konu anlatımı. Günlük plan, oturum ve ilerleme olduğu gibi kalır.
    if (packet.template === 'D') {
      const found = readTopic(text, current.channel ?? -1)
      if (!found) return { kind: 'hata', message: 'Bu konu telefondaki kütüphanede yok. Uygulamayı güncelleyin.' }
      update({ ...current, seenPackets: [...current.seenPackets, text] })
      setTopic(found)
      setTopicRaw(text)
      setFeedback(null)
      setNotice('')
      setView('konu')
      return { kind: 'kabul' }
    }
    if (packet.template !== 'G' && packet.template !== 'T') {
      return { kind: 'hata', message: 'Bu etkinlik türü bu uygulamada henüz yok. Günlük plan bekleniyor.' }
    }
    if (packet.params[0] !== LIBRARY_VERSION) {
      return { kind: 'hata', message: 'Bu plan yeni bir ders kütüphanesi istiyor. Uygulamayı güncelleyin.' }
    }

    // T paketi: tek konu dersi. Önce konu notları, sonra o konunun alıştırmaları.
    // Günlük plan kaydı (lastPacketRaw/Date) değişmez, çevrimdışı takvim G planından sürer.
    if (packet.template === 'T') {
      const lesson = buildLesson(text, current.channel ?? -1)
      if (!lesson) return { kind: 'hata', message: 'Bu ders telefondaki kütüphanede yok. Uygulamayı güncelleyin.' }
      const notes = lesson.steps[0].content.kind === 'notes' ? [...lesson.steps[0].content.notes] : []
      const session = startSession(packet, text, current.progress, { title: lesson.title, notes }, current.levels)
      if (session.questions.length === 0) return { kind: 'hata', message: 'Ders boş geldi, tekrar dinleniyor.' }
      update({ ...current, session, seenPackets: [...current.seenPackets, text] })
      setFeedback(null)
      setNotice('')
      setView('plan')
      return { kind: 'kabul' }
    }

    const session = startSession(packet, text, current.progress, null, current.levels)
    if (session.questions.length === 0) return { kind: 'hata', message: 'Plan boş geldi, tekrar dinleniyor.' }

    update({
      ...current,
      session,
      lastPacketRaw: text,
      lastPacketDate: todayKey(),
      seenPackets: [...current.seenPackets, text],
    })
    setFeedback(null)
    setNotice('')
    setView('plan')
    return { kind: 'kabul' }
  }

  function handleAnswer(given: string) {
    const current = savedRef.current
    if (!current.session) return
    stopSpeaking()
    const result = answer(current.session, given, current.progress, current.levels)
    update({ ...current, session: result.session, progress: result.progress, levels: result.levels ?? current.levels })
    setFeedback({ correct: result.correct, message: result.message })
    setNotice('')
    if (result.session.phase === 'bitti') setView('bitti')
  }

  function handleContinue() {
    const current = savedRef.current
    if (!current.session) return
    stopSpeaking()
    update({ ...current, session: continueAfterHint(current.session) })
    setFeedback(null)
  }

  function handleChannel(channel: number) {
    update({ ...savedRef.current, channel })
    if (view === 'kanal') setView('dinle')
  }

  // Demo profili: ilerleme ve seviyeler o profile ayarlanır, eski plan silinir ki aynı yayın yeniden açılabilsin
  function handleProfile(id: string) {
    const profile = DEMO_PROFILES.find((p) => p.id === id)
    if (!profile) return
    update({
      ...savedRef.current,
      progress: structuredClone(profile.progress),
      levels: structuredClone(profile.levels),
      profileId: profile.id,
      session: null,
      seenPackets: [],
      lastPacketRaw: null,
      lastPacketDate: null,
    })
    setFeedback(null)
    setNotice('')
    setView('dinle')
  }

  function handleReset() {
    const channel = savedRef.current.channel
    resetState()
    update({ ...loadState(), channel })
    setFeedback(null)
    setNotice('')
    setView(channel === null ? 'kanal' : 'dinle')
  }

  // Oturumu silmeden dinleme ekranına geç. Yeni bir G paketi kabul edilirse yarım oturumun yerine geçer
  // (o ana kadarki ilerleme zaten kaydedildi).
  function goListen() {
    stopSpeaking()
    setFeedback(null)
    setNotice('')
    setSettingsOpen(false)
    setView('dinle')
  }

  /** Yarım plan varsa dinleme ekranından ona dönüş: başlanmışsa soruya, başlanmamışsa plan özetine. */
  function backToPlan() {
    const session = savedRef.current.session
    if (!session || session.phase === 'bitti') return
    setView(session.index > 0 || session.results.length > 0 ? 'ders' : 'plan')
  }

  function renderView() {
    const session = saved.session
    if (view === 'kanal' || saved.channel === null) return <ChannelScreen onSave={handleChannel} />
    if (view === 'konu' && topic) {
      const resumable = session !== null && session.phase !== 'bitti'
      return <TopicScreen topic={topic} onBackToPlan={resumable ? backToPlan : undefined} onListen={goListen} />
    }
    if (view === 'plan' && session) {
      return (
        <PlanScreen
          session={session}
          notice={notice}
          onStart={() => {
            setNotice('')
            setView('ders')
          }}
          onListen={goListen}
        />
      )
    }
    if (view === 'ders' && session && session.phase !== 'bitti') {
      return (
        <>
          {notice && <p className="banner banner-info">{notice}</p>}
          <QuestionScreen session={session} feedback={feedback} onAnswer={handleAnswer} onContinue={handleContinue} />
        </>
      )
    }
    if ((view === 'bitti' || view === 'ders') && session?.phase === 'bitti') {
      return (
        <DoneScreen
          session={session}
          lastMessage={feedback && !feedback.correct ? feedback.message : ''}
          onListen={goListen}
        />
      )
    }
    const resumable = session !== null && session.phase !== 'bitti'
    return (
      <ListenScreen
        channel={saved.channel}
        notice={notice}
        onPacket={handlePacket}
        onBackToPlan={resumable ? backToPlan : undefined}
      />
    )
  }

  // Dinleme ekranına geçişte aktarım bileşeni kaldırılır ve yayın durur.
  // Konu ekranında yalnızca alınan D paketi aktarılır; oturum ve ilerleme kullanılmaz.
  const relay = settingsOpen ? null
    : view === 'konu' && topic ? relayTopicPacket(topicRaw, saved.channel)
    : view === 'plan' || view === 'ders' || view === 'bitti' ? relayPacket(saved) : null

  return (
    <main className="app">
      <Header
        channel={saved.channel}
        onSettings={settingsOpen ? undefined : () => {
          stopSpeaking()
          setSettingsOpen(true)
        }}
      />
      {settingsOpen ? (
        <SettingsScreen
          channel={saved.channel}
          profileId={saved.profileId}
          onChannel={handleChannel}
          onProfile={handleProfile}
          onReset={handleReset}
          onListen={goListen}
          onClose={() => setSettingsOpen(false)}
        />
      ) : (
        renderView()
      )}
      {relay && saved.channel !== null && (
        <RelayButton key={view + relay} raw={relay} channel={saved.channel} />
      )}
    </main>
  )
}
