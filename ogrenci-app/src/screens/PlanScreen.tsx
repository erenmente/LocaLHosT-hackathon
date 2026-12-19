import type { SessionState } from '../state/session'
import { SUBJECTS, SUBJECT_ICONS, SUBJECT_LABELS } from '../components/subjects'

type Props = {
  session: SessionState
  notice: string
  onStart: () => void
  /** Planı silmeden dinleme ekranına geçer (ör. kayıttan yeni yayın). */
  onListen: () => void
}

// Günlük plan özeti: gün, ders başına soru sayısı, kişisel tekrar soruları.
export function PlanScreen({ session, notice, onStart, onListen }: Props) {
  const reviewCount = session.questions.filter((q) => q.review).length

  return (
    <>
      {notice && <p className="banner banner-info">{notice}</p>}
      <section className="card stack">
        <p className="hero-icon" aria-hidden="true">
          📋
        </p>
        <h2 className="center">{session.day}. gün planın hazır!</h2>
        <ul className="plan-list">
          {SUBJECTS.map((subject) => {
            const count = session.questions.filter((q) => q.subject === subject && !q.review).length
            if (count === 0) return null
            return (
              <li key={subject} className={`plan-row plan-${subject}`}>
                <span>
                  <span aria-hidden="true">{SUBJECT_ICONS[subject]}</span> {SUBJECT_LABELS[subject]}
                </span>
                <strong>{count} soru</strong>
              </li>
            )
          })}
          {reviewCount > 0 && (
            <li className="plan-row plan-review">
              <span>
                <span aria-hidden="true">🔁</span> Sana özel tekrar
              </span>
              <strong>{reviewCount} soru</strong>
            </li>
          )}
        </ul>
        <p className="muted center">Toplam {session.questions.length} soru. Acele etme, her soruyu dikkatle oku.</p>
        <button type="button" className="big" onClick={onStart}>
          Başla
        </button>
        <button type="button" className="secondary" onClick={onListen}>
          📻 Yeni yayın dinle
        </button>
      </section>
    </>
  )
}
