import { summary, type SessionState } from '../state/session'
import { SUBJECTS, SUBJECT_ICONS, SUBJECT_LABELS } from '../components/subjects'
import { SpeakButton } from '../components/SpeakButton'
import { Icon } from '../components/Icon'

type Props = {
  session: SessionState
  lastMessage: string
  onListen: () => void
  /** Ders bitti ve yarım kalan günlük plan varsa ona dönüş */
  onResumePlan?: () => void
}

function encouragement(correct: number, total: number): string {
  const ratio = total === 0 ? 0 : correct / total
  if (ratio >= 0.8) return 'Harika bir gün! Çok iyi çalıştın.'
  if (ratio >= 0.5) return 'Güzel iş! Her gün biraz daha iyi oluyorsun.'
  return 'Bugün çok şey öğrendin. Yanlışlar da öğrenmenin parçası!'
}

// Gün sonu: doğru sayısı, ders bazında özet, cesaretlendirici mesaj.
export function DoneScreen({ session, lastMessage, onListen, onResumePlan }: Props) {
  const result = summary(session)
  const message = encouragement(result.correct, result.total)
  const ratio = result.total === 0 ? 0 : result.correct / result.total
  const stars = ratio >= 0.8 ? 3 : ratio >= 0.5 ? 2 : 1

  return (
    <>
      {lastMessage && (
        <p className="banner banner-warn">{lastMessage.replace(' Bugünkü planı bitirdin.', '')}</p>
      )}
      <section className="card stack center">
        {/* Yıldız sayısı yalnızca görünüm: cesaretlendirme eşikleriyle aynı */}
        <p className="stars" aria-hidden="true">
          {[1, 2, 3].map((n) => (
            <Icon key={n} name="star" className={n <= stars ? 'lit' : undefined} />
          ))}
        </p>
        <h2>Bugünkü planı bitirdin!</h2>
        <p className="score">
          <strong>{result.correct}</strong> / {result.total} doğru
        </p>
        <ul className="plan-list">
          {SUBJECTS.map((subject) => {
            const s = result.bySubject[subject]
            if (s.total === 0) return null
            return (
              <li key={subject} className={`plan-row plan-${subject}`}>
                <span>
                  <Icon name={SUBJECT_ICONS[subject]} /> {SUBJECT_LABELS[subject]}
                </span>
                <strong>
                  {s.correct}/{s.total}
                </strong>
              </li>
            )
          })}
        </ul>
        <div className="encourage-row">
          <p className="encourage">{message}</p>
          <SpeakButton text={`${result.total} sorudan ${result.correct} tanesini ilk denemede bildin. ${message}`} />
        </div>
        <p className="muted next-note">
          <Icon name="radio" /> Yarın yeni plan sesle gelecek.
        </p>
        {onResumePlan && (
          <button type="button" className="big" onClick={onResumePlan}>
            Günlük plana devam et
          </button>
        )}
        <button type="button" className="secondary" onClick={onListen}>
          Yeni planı dinle
        </button>
      </section>
    </>
  )
}
