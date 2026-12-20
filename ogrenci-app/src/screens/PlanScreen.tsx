import type { SessionState } from '../state/session'
import { SUBJECTS, SUBJECT_ICONS, SUBJECT_LABELS } from '../components/subjects'
import { Icon } from '../components/Icon'
import { PageTitle } from '../components/PageTitle'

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
  const lesson = session.lesson

  // T paketi: önce konu anlatımı, sonra alıştırma
  if (lesson) {
    return (
      <>
        {notice && <p className="banner banner-info">{notice}</p>}
        <PageTitle title={lesson.title} text="Bugünkü dersin. Önce notları oku, sonra alıştırmaları çöz." />
        <section className="card stack">
          <div className="summary-head">
            <span className="step-badge">1</span>
            <h2>Konu notları</h2>
          </div>
          <ol className="lesson-notes">
            {lesson.notes.map((note, i) => (
              <li key={i}>{note}</li>
            ))}
          </ol>
          <p className="plan-total">
            <strong>Okuduktan sonra {session.questions.length} alıştırma sorusu var.</strong> Notları dikkatle oku.
          </p>
          <button type="button" className="big" onClick={onStart}>
            Alıştırmalara başla
          </button>
          <button type="button" className="secondary" onClick={onListen}>
            <Icon name="radio" /> Yeni yayın dinle
          </button>
        </section>
      </>
    )
  }

  return (
    <>
      {notice && <p className="banner banner-info">{notice}</p>}
      <PageTitle title="Bugünün planı" text={`${session.day}. gün planın hazır! Acele etme, her soruyu dikkatle oku.`} />
      <section className="card stack">
        <div className="summary-head">
          <span className="step-badge">{session.questions.length}</span>
          <h2>Bugün çözeceğin sorular</h2>
        </div>
        <ul className="plan-list">
          {SUBJECTS.map((subject) => {
            const count = session.questions.filter((q) => q.subject === subject && !q.review).length
            if (count === 0) return null
            return (
              <li key={subject} className={`plan-row plan-${subject}`}>
                <span>
                  <Icon name={SUBJECT_ICONS[subject]} /> {SUBJECT_LABELS[subject]}
                </span>
                <strong>{count} soru</strong>
              </li>
            )
          })}
          {reviewCount > 0 && (
            <li className="plan-row plan-review">
              <span>
                <Icon name="repeat" /> Sana özel tekrar
              </span>
              <strong>{reviewCount} soru</strong>
            </li>
          )}
        </ul>
        <p className="plan-total">
          <strong>Toplam {session.questions.length} soru.</strong> Takılırsan ipucu gelir.
        </p>
        <button type="button" className="big" onClick={onStart}>
          Başla
        </button>
        <button type="button" className="secondary" onClick={onListen}>
          <Icon name="radio" /> Yeni yayın dinle
        </button>
      </section>
    </>
  )
}
