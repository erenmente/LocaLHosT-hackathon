import { useRef, useState } from 'react'
import { decodePacket } from '@shared/yanki/protocol'
import { decodeWeekly, isWeeklyText } from '@shared/yanki/weekly'
import { buildLesson } from '@shared/yanki/seed'
import { readTopic, type Topic } from '@shared/yanki/topics'
import { TopicScreen } from './screens/TopicScreen'
import { answer, continueAfterHint, startSession } from './state/session'
import { loadState, resetState, saveState, type SavedState } from './state/storage'
import { nextOfflinePacket, todayKey } from './state/calendar'
import { DEMO_PROFILES } from './state/profiles'
import { LIBRARY_VERSION, relayPacket, relayTopicPacket } from './state/relay'
import { ShareCard } from './components/ShareCard'
import { stopSpeaking } from './audio/speak'
import { Header } from './components/Header'
import { Icon } from './components/Icon'
import { ChannelScreen } from './screens/ChannelScreen'
import { ListenScreen, type PacketOutcome, type PacketSource } from './screens/ListenScreen'
import { PlanScreen } from './screens/PlanScreen'
import { QuestionScreen, type Feedback } from './screens/QuestionScreen'
import { DoneScreen } from './screens/DoneScreen'
import { SettingsScreen } from './screens/SettingsScreen'
import { ProgramScreen } from './screens/ProgramScreen'
import { WeeklyDayScreen } from './screens/WeeklyDayScreen'
import { LevelsScreen } from './screens/LevelsScreen'
import { BottomNav, type Tab } from './components/BottomNav'
import { STAR_SKILLS, starsOf, totalStars } from './components/LevelStars'
import type { StudentLevels } from '@shared/yanki/seed'
import {
  activeProgram,
  answerDay,
  continueDay,
  dayKey,
  leaveDay,
  listPrograms,
  loadWeekly,
  markDayRead,
  openDay,
  profileKey,
  profileWeekly,
  receiveProgram,
  resetProfileWeekly,
  restartDay,
  saveWeekly,
  selectProgram,
  shareText,
  unfinishedDay,
  type WeeklySaved,
} from './state/weekly'

type View = 'kanal' | 'dinle' | 'plan' | 'ders' | 'bitti' | 'konu' | 'program' | 'hafta-ders'

/** Açık olan haftalık ders */
type WeekDay = { programId: string; dayIndex: number }

type Boot = { saved: SavedState; view: View; notice: string; weekly: WeeklySaved; weekDay: WeekDay | null }

/** Yarım kalan günlük planı geri getirir (ders oturumunun yerine). */
function resumeState(s: SavedState): SavedState {
  return { ...s, session: s.pausedSession, pausedSession: null }
}

/** Oturuma başlanmışsa soru ekranı, başlanmamışsa plan özeti. */
function viewFor(session: SavedState['session']): View {
  return session && (session.index > 0 || session.results.length > 0) ? 'ders' : 'plan'
}

/** Ders paketi gelirken bekletilecek günlük plan: yarım kalan G planı (ders değil) ya da zaten bekleyen. */
function planToPause(s: SavedState): SavedState['pausedSession'] {
  const session = s.session
  if (session && !session.lesson && session.phase !== 'bitti') return session
  return s.pausedSession
}

// Açılış: yarım plan varsa sürdür (A6); yoksa ve yayın gelmediyse çevrimdışı takvimle günü aç (A7).
function boot(): Boot {
  const weekly = loadWeekly()
  return { weekly, weekDay: null, ...bootDaily(loadState(), weekly) }
}

// Günlük plan önceliklidir (eski davranış). Ardından yarım haftalık ders, sonra haftalık program ekranı.
function bootDaily(saved: SavedState, weekly: WeeklySaved): Omit<Boot, 'weekly' | 'weekDay'> & { weekDay?: WeekDay | null } {
  if (saved.channel === null) return { saved, view: 'kanal', notice: '' }

  const session = saved.session
  if (session && session.phase !== 'bitti') {
    const started = session.index > 0 || session.results.length > 0
    return { saved, view: started ? 'ders' : 'plan', notice: started ? 'Kaldığın yerden devam ediyorsun.' : '' }
  }

  // Ders bitmiş ama yarım kalan günlük plan bekliyorsa ona dön
  if (saved.pausedSession && saved.pausedSession.phase !== 'bitti') {
    const resumed = resumeState(saved)
    saveState(resumed)
    return { saved: resumed, view: viewFor(resumed.session), notice: 'Yarım kalan günlük planına devam ediyorsun.' }
  }

  const key = profileKey(saved.profileId)
  const unfinished = unfinishedDay(weekly, key)
  if (unfinished) return { saved, view: 'hafta-ders', notice: 'Kaldığın yerden devam ediyorsun.', weekDay: unfinished }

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
  if (doneToday) return { saved, view: 'bitti', notice: '' }
  return { saved, view: activeProgram(profileWeekly(weekly, key)) ? 'program' : 'dinle', notice: '' }
}

export default function App() {
  const [initial] = useState(boot)
  const [saved, setSaved] = useState<SavedState>(initial.saved)
  const [view, setView] = useState<View>(initial.view)
  const [notice, setNotice] = useState(initial.notice)
  const [feedback, setFeedback] = useState<Feedback>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  // Yıldızlarım ekranı (ayarlar gibi üstte açılır, alttaki ekran olduğu gibi kalır)
  const [levelsOpen, setLevelsOpen] = useState(false)
  // Cevapla yeni yıldız kazanıldıysa kutlama şeridi
  const [starUp, setStarUp] = useState('')
  // D paketiyle açılan konu anlatımı: kaydedilmez, oturum ve ilerleme değişmez
  const [topic, setTopic] = useState<Topic | null>(null)
  // Konunun alındığı orijinal paket metni: aktarımda yalnızca bu yayınlanır
  const [topicRaw, setTopicRaw] = useState<string | null>(null)
  const [weekly, setWeekly] = useState<WeeklySaved>(initial.weekly)
  const [weekDay, setWeekDay] = useState<WeekDay | null>(initial.weekDay)
  // Yeni program alındığında Programım ekranının üstündeki kutlama
  const [programNotice, setProgramNotice] = useState<{ title: string; text: string } | null>(null)
  const weeklyRef = useRef(weekly)
  // "Tekrar çalış" ders ekranını baştan (anlatımla) açsın diye anahtar
  const [dayRun, setDayRun] = useState(0)

  // Aynı anda gelen iki olay (öğretmen paketi 3 kez çalar) eski state görmesin diye en güncel kayıt ref'te
  const savedRef = useRef(saved)

  function update(next: SavedState) {
    savedRef.current = next
    setSaved(next)
    saveState(next)
  }

  function updateWeekly(next: WeeklySaved) {
    weeklyRef.current = next
    setWeekly(next)
    saveWeekly(next)
  }

  const currentKey = () => profileKey(savedRef.current.profileId)

  /** W paketi: haftalık program. Günlük plan, oturum ve eski kayıt değişmez. */
  function handleWeekly(text: string, source: PacketSource): PacketOutcome {
    const current = savedRef.current
    const r = receiveProgram(weeklyRef.current, currentKey(), text, current.channel ?? -1)
    if (r.status === 'red') {
      if (r.reason === 'kanal') {
        const channel = decodeBroadcastChannel(text)
        return { kind: 'yoksay', message: `Kanal ${channel} programı duyuldu. Senin kanalın ${current.channel}, beklemeye devam.` }
      }
      const typo = source === 'elle' && (r.reason === 'saglama' || r.reason === 'bicim')
      return { kind: 'hata', message: typo ? 'Paket eksik ya da hatalı yazılmış. Kontrol edip tekrar yaz.' : r.message }
    }
    if (r.status === 'cakisma') return { kind: 'hata', message: r.message }
    updateWeekly(r.saved)
    setProgramNotice(r.status === 'yeni' ? { title: 'Yeni programın hazır!', text: r.message } : null)
    setNotice(r.status === 'tekrar' ? r.message : '')
    setFeedback(null)
    setWeekDay(null)
    setView('program')
    return { kind: 'kabul' }
  }

  function handlePacket(raw: string, source: PacketSource): PacketOutcome {
    const text = raw.trim()
    const current = savedRef.current
    if (isWeeklyText(text)) return handleWeekly(text, source)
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
      update({ ...current, session, pausedSession: planToPause(current), seenPackets: [...current.seenPackets, text] })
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
      pausedSession: null,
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
    setStarUp(starUpMessage(current.levels, result.levels ?? current.levels))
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
    setStarUp('')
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
      pausedSession: null,
      seenPackets: [],
      lastPacketRaw: null,
      lastPacketDate: null,
    })
    setFeedback(null)
    setNotice('')
    setWeekDay(null)
    // Programlar cihazda kalır; ilerleme seçilen profilin kendi kaydıdır
    setView(activeProgram(profileWeekly(weeklyRef.current, profileKey(profile.id))) ? 'program' : 'dinle')
  }

  function handleReset() {
    const channel = savedRef.current.channel
    updateWeekly(resetProfileWeekly(weeklyRef.current, currentKey()))
    setWeekDay(null)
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
    setStarUp('')
    setSettingsOpen(false)
    setLevelsOpen(false)
    setView('dinle')
  }

  /** Yarım plan varsa dinleme ekranından ona dönüş: başlanmışsa soruya, başlanmamışsa plan özetine. */
  function backToPlan() {
    const session = savedRef.current.session
    if (!session || session.phase === 'bitti') return resumePlan()
    setView(viewFor(session))
  }

  /** Ders bitince (ya da dinleme ekranından) bekleyen günlük plana dönüş. */
  function resumePlan() {
    const current = savedRef.current
    if (!current.pausedSession || current.pausedSession.phase === 'bitti') return
    stopSpeaking()
    const next = resumeState(current)
    update(next)
    setFeedback(null)
    setNotice('Yarım kalan günlük planına devam ediyorsun.')
    setView(viewFor(next.session))
  }

  // ---- Haftalık ders ----

  function openProgram() {
    stopSpeaking()
    updateWeekly(leaveDay(weeklyRef.current, currentKey()))
    setWeekDay(null)
    setFeedback(null)
    setNotice('')
    setStarUp('')
    setSettingsOpen(false)
    setLevelsOpen(false)
    setView('program')
  }

  function handleOpenDay(dayIndex: number) {
    const pw = profileWeekly(weeklyRef.current, currentKey())
    const program = activeProgram(pw)
    if (!program) return
    const opened = openDay(weeklyRef.current, currentKey(), program.id, dayIndex, savedRef.current.levels)
    if (!opened) return
    updateWeekly(opened.saved)
    setProgramNotice(null)
    setFeedback(null)
    setNotice('')
    setWeekDay({ programId: program.id, dayIndex })
    setView('hafta-ders')
  }

  function handleWeeklyAnswer(given: string) {
    if (!weekDay) return
    stopSpeaking()
    const current = savedRef.current
    const r = answerDay(weeklyRef.current, currentKey(), weekDay.programId, weekDay.dayIndex, given, current.progress, current.levels)
    if (!r) return
    updateWeekly(r.saved)
    setStarUp(starUpMessage(current.levels, r.levels))
    update({ ...current, progress: r.progress, levels: r.levels })
    setFeedback({ correct: r.correct, message: r.message.replace('Bugünkü planı bitirdin.', 'Dersi bitirdin.') })
    setNotice('')
  }

  function handleWeeklyContinue() {
    if (!weekDay) return
    stopSpeaking()
    updateWeekly(continueDay(weeklyRef.current, currentKey(), weekDay.programId, weekDay.dayIndex))
    setFeedback(null)
  }

  function handleWeeklyRead() {
    if (!weekDay) return
    stopSpeaking()
    updateWeekly(markDayRead(weeklyRef.current, currentKey(), weekDay.programId, weekDay.dayIndex))
  }

  function handleWeeklyRestart() {
    if (!weekDay) return
    updateWeekly(restartDay(weeklyRef.current, currentKey(), weekDay.programId, weekDay.dayIndex))
    setFeedback(null)
    setNotice('')
    // Ekran yeniden anlatımla açılsın
    setDayRun((n) => n + 1)
  }

  /** "Bugün" sekmesi: süren plan ya da ders, bitmişse özet, hiçbiri yoksa dinleme ekranı. */
  function goToday() {
    stopSpeaking()
    setSettingsOpen(false)
    setLevelsOpen(false)
    setStarUp('')
    const current = savedRef.current
    const session = current.session
    if (session && session.phase !== 'bitti') return setView(viewFor(session))
    if (current.pausedSession && current.pausedSession.phase !== 'bitti') return resumePlan()
    const unfinished = unfinishedDay(weeklyRef.current, currentKey())
    if (unfinished) {
      setWeekDay(unfinished)
      return setView('hafta-ders')
    }
    if (session?.phase === 'bitti' && current.lastPacketDate === todayKey()) return setView('bitti')
    setView('dinle')
  }

  function handleTab(tab: Tab) {
    if (tab === 'bugun') return goToday()
    if (tab === 'dinle') return goListen()
    if (tab === 'program') return openProgram()
    stopSpeaking()
    setSettingsOpen(false)
    setLevelsOpen(true)
    window.scrollTo({ top: 0 })
  }

  function activeTab(): Tab | null {
    if (settingsOpen) return null
    if (levelsOpen) return 'yildiz'
    if (view === 'program' || view === 'hafta-ders') return 'program'
    if (view === 'dinle') return 'dinle'
    return 'bugun'
  }

  function renderView() {
    const session = saved.session
    // Dönülebilecek yarım plan: süren oturum ya da ders yüzünden bekleyen günlük plan
    const paused = saved.pausedSession !== null && saved.pausedSession.phase !== 'bitti'
    const resumable = (session !== null && session.phase !== 'bitti') || paused
    if (view === 'kanal' || saved.channel === null) return <ChannelScreen onSave={handleChannel} />
    const key = profileKey(saved.profileId)
    const pw = profileWeekly(weekly, key)
    if (view === 'hafta-ders' && weekDay) {
      const program = pw.store.programs[weekDay.programId]
      const daySession = pw.sessions[dayKey(weekDay.programId, weekDay.dayIndex)]
      if (program && daySession) {
        return (
          <>
          {starUp && <StarBanner text={starUp} />}
          <WeeklyDayScreen
            key={`${weekDay.programId}-${weekDay.dayIndex}-${dayRun}`}
            program={program}
            dayIndex={weekDay.dayIndex}
            session={daySession}
            feedback={feedback}
            notice={notice}
            onAnswer={handleWeeklyAnswer}
            onContinue={handleWeeklyContinue}
            onRead={handleWeeklyRead}
            onRestart={handleWeeklyRestart}
            onBack={openProgram}
            levels={saved.levels}
          />
          </>
        )
      }
    }
    const program = activeProgram(pw)
    if ((view === 'program' || view === 'hafta-ders') && program) {
      return (
        <ProgramScreen
          program={program}
          shareRaw={shareText(weekly, program.id)}
          programs={listPrograms(pw)}
          today={todayKey()}
          notice={programNotice}
          onOpenDay={handleOpenDay}
          onSelectProgram={(id) => {
            updateWeekly(selectProgram(weeklyRef.current, key, id))
            setProgramNotice(null)
          }}
          onListen={goListen}
        />
      )
    }
    if (view === 'konu' && topic) {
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
          {starUp && <StarBanner text={starUp} />}
          <QuestionScreen session={session} feedback={feedback} onAnswer={handleAnswer} onContinue={handleContinue} levels={saved.levels} />
        </>
      )
    }
    if ((view === 'bitti' || view === 'ders') && session?.phase === 'bitti') {
      return (
        <>
        {starUp && <StarBanner text={starUp} />}
        <DoneScreen
          session={session}
          lastMessage={feedback && !feedback.correct ? feedback.message : ''}
          onListen={goListen}
          onResumePlan={paused ? resumePlan : undefined}
        />
        </>
      )
    }
    return (
      <ListenScreen
        channel={saved.channel}
        notice={notice}
        onPacket={handlePacket}
        onBackToPlan={resumable ? backToPlan : undefined}
      />
    )
  }

  // Telefondan telefona aktarım (G, T, D): yalnızca alınan orijinal paket. W paylaşımı Programım ekranında.
  const relay = settingsOpen || levelsOpen ? null
    : view === 'konu' && topic ? relayTopicPacket(topicRaw, saved.channel)
    : view === 'plan' || view === 'ders' || view === 'bitti' ? relayPacket(saved) : null
  const hasChannel = saved.channel !== null && view !== 'kanal'
  const hasProgram = !!activeProgram(profileWeekly(weekly, profileKey(saved.profileId)))
  const name = profileName(saved.profileId)

  return (
    <main className="app">
      <Header
        channel={saved.channel}
        name={name}
        stars={hasChannel ? totalStars(saved.levels) : null}
        onStars={() => handleTab('yildiz')}
        onSettings={settingsOpen || !hasChannel ? undefined : () => {
          stopSpeaking()
          setLevelsOpen(false)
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
      ) : levelsOpen ? (
        <LevelsScreen levels={saved.levels} name={name} onBack={() => setLevelsOpen(false)} />
      ) : (
        renderView()
      )}
      {relay && saved.channel !== null && (
        <ShareCard
          key={relay}
          raw={relay}
          channel={saved.channel}
          title={view === 'konu' ? 'Konuyu sesle aktar' : saved.session?.lesson ? 'Dersi sesle aktar' : 'Planı sesle aktar'}
          what="Yalnızca öğretmenden gelen yayın gider; cevapların, profilin ve ilerlemen gitmez."
          doneMessage="Yayın bitti. Arkadaşının telefonunda açılmadıysa tekrar aktarabilirsin."
        />
      )}
      {hasChannel && <BottomNav active={activeTab()} hasProgram={hasProgram} onSelect={handleTab} />}
    </main>
  )
}

/** Demo profilindeki ad ("Ayşe — ..." → "Ayşe") */
function profileName(id: string | null): string | null {
  const label = DEMO_PROFILES.find((p) => p.id === id)?.label
  return label ? label.split(' — ')[0] : null
}

/** Bir işlemde yıldız arttıysa kutlama cümlesi. Yıldız azalması hiç gösterilmez. */
function starUpMessage(before: StudentLevels, after: StudentLevels): string {
  for (const s of STAR_SKILLS) {
    const now = starsOf(after, s.code)
    if (now > starsOf(before, s.code)) return `Yeni yıldız! ${s.label} işleminde artık ${now} yıldızın var.`
  }
  return ''
}

function StarBanner({ text }: { text: string }) {
  return (
    <p className="banner banner-star" role="status">
      <Icon name="star" />
      <span>{text}</span>
    </p>
  )
}

/** Başka kanaldan gelen W paketinin kanal numarası (mesaj için) */
function decodeBroadcastChannel(text: string): number | string {
  const r = decodeWeekly(text)
  return r.ok ? r.packet.channel : '?'
}
