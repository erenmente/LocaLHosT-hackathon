import { useState } from 'react'
import { findTopic } from '@shared/yanki/topics'
import { weeklyDayStatus, type StudentLevels, type WeeklyProgram } from '@shared/yanki/seed'
import { weeklyDayDate } from '@shared/yanki/weekly'
import { summary, type SessionState } from '../state/session'
import { sessionStarted } from '../state/weekly'
import { QuestionScreen, type Feedback } from './QuestionScreen'
import { formatDay } from '../components/dates'
import { SUBJECT_ICONS, SUBJECT_LABELS } from '../components/subjects'
import { SpeakButton } from '../components/SpeakButton'
import { Icon } from '../components/Icon'

type Props = {
  program: WeeklyProgram
  dayIndex: number
  session: SessionState
  feedback: Feedback
  notice: string
  onAnswer: (given: string) => void
  onContinue: () => void
  onRead: () => void
  onRestart: () => void
  onBack: () => void
  levels?: StudentLevels
}

// Haftalık programın bir günü: önce konu anlatımı, sonra yalnızca o kazanımın soruları, sonda sonuç.
// Soru olmayan günler okuma dersidir: "Okumayı tamamladım" ile biter.
export function WeeklyDayScreen({ program, dayIndex, session, feedback, notice, onAnswer, onContinue, onRead, onRestart, onBack, levels }: Props) {
  const reading = session.questions.length === 0
  // Başlanmış ders kaldığı yerden sorularla açılır; yeni ders anlatımla
  const [stage, setStage] = useState<'anlatim' | 'sorular'>(sessionStarted(session) && !reading ? 'sorular' : 'anlatim')
  const topic = findTopic(program.packet.days[dayIndex].topic)
  const status = weeklyDayStatus(program, dayIndex)
  const when = formatDay(weeklyDayDate(program.packet, dayIndex))
  if (!topic) return null

  const head = (
    <p className="muted small with-icon">
      <Icon name="plan" /> {dayIndex + 1}. gün · {when.weekday}, {when.date}
    </p>
  )

  if (!reading && stage === 'sorular' && session.phase === 'bitti') {
    const result = summary(session)
    const ratio = result.total === 0 ? 0 : result.correct / result.total
    const stars = ratio >= 0.8 ? 3 : ratio >= 0.5 ? 2 : 1
    const text =
      ratio >= 0.8 ? 'Harika bir ders! Çok iyi çalıştın.' : ratio >= 0.5 ? 'Güzel iş! Her gün biraz daha iyi oluyorsun.' : 'Bugün çok şey öğrendin. Yanlışlar da öğrenmenin parçası!'
    return (
      <>
        {feedback && !feedback.correct && <p className="banner banner-warn">{feedback.message.replace(' Bugünkü planı bitirdin.', '')}</p>}
        <section className="card stack center">
          {head}
          <p className="stars" aria-hidden="true">
            {[1, 2, 3].map((n) => (
              <Icon key={n} name="star" className={n <= stars ? 'lit' : undefined} />
            ))}
          </p>
          <h2>{topic.title} dersini bitirdin!</h2>
          <p className="score">
            <strong>{result.correct}</strong> / {result.total} doğru
          </p>
          <div className="encourage-row">
            <p className="encourage">{text}</p>
            <SpeakButton text={`${result.total} sorudan ${result.correct} tanesini ilk denemede bildin. ${text}`} />
          </div>
          <button type="button" className="big" onClick={onBack}>
            Programıma dön
          </button>
          <button type="button" className="secondary" onClick={onRestart}>
            <Icon name="repeat" /> Tekrar çalış
          </button>
        </section>
      </>
    )
  }

  if (!reading && stage === 'sorular') {
    return (
      <>
        {notice && <p className="banner banner-info">{notice}</p>}
        <QuestionScreen session={session} feedback={feedback} onAnswer={onAnswer} onContinue={onContinue} levels={levels} />
        <button type="button" className="secondary" onClick={() => setStage('anlatim')}>
          <Icon name="book" /> Konu anlatımına bak
        </button>
        <button type="button" className="secondary" onClick={onBack}>
          <Icon name="back" /> Programıma dön
        </button>
      </>
    )
  }

  return (
    <>
      {notice && <p className="banner banner-info">{notice}</p>}
      <section className="card stack">
        {head}
        <div className="plan-head">
          <p className="hero-icon">
            <Icon name={SUBJECT_ICONS[topic.subject]} />
          </p>
          <div>
            <p className="topic-meta">
              {SUBJECT_LABELS[topic.subject]} · {topic.unit}
            </p>
            <h2>{topic.title}</h2>
          </div>
        </div>
        <div className="topic-text">
          {topic.paragraphs.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
        <SpeakButton text={[topic.title, ...topic.paragraphs].join(' ')} label="Konuyu sesli oku" />
        {reading ? (
          status.read ? (
            <p className="banner banner-ok with-icon">
              <Icon name="check" />
              <span>Bu dersi okudun. Tamamlandı!</span>
            </p>
          ) : (
            <button type="button" className="big" onClick={onRead}>
              <Icon name="check" /> Okumayı tamamladım
            </button>
          )
        ) : (
          <>
            <p className="plan-total">
              <strong>{session.questions.length} soru seni bekliyor.</strong> Önce konuyu dikkatle oku.
            </p>
            <button type="button" className="big" onClick={() => setStage('sorular')}>
              {sessionStarted(session) ? (session.phase === 'bitti' ? 'Sonucu gör' : 'Sorulara devam et') : 'Sorulara geç'}
            </button>
          </>
        )}
        <button type="button" className={reading && status.read ? 'big' : 'secondary'} onClick={onBack}>
          <Icon name="back" /> Programıma dön
        </button>
      </section>
    </>
  )
}
