import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { Question, StudentLevels } from '@shared/yanki/seed'
import { currentQuestion, type SessionState } from '../state/session'
import { SubjectBadge } from '../components/SubjectBadge'
import { SpeakButton } from '../components/SpeakButton'
import { Icon } from '../components/Icon'
import { LevelStars, starSkillLabel, starsOf } from '../components/LevelStars'

export type Feedback = { correct: boolean; message: string } | null

/** Cevap/Anladım dokunuşundan sonra bu süre içindeki dokunuşlar yok sayılır (çift dokunuş yeni soruyu cevaplamasın). */
const TAP_LOCK_MS = 500
/** Ekrandaki soru/faz değişince kısa kilit (eski dokunuş yeni ekrana düşmesin). */
const CHANGE_LOCK_MS = 300

type Props = {
  session: SessionState
  feedback: Feedback
  onAnswer: (given: string) => void
  onContinue: () => void
  /** Verilirse dört işlem sorularında o işlemin yıldızı gösterilir */
  levels?: StudentLevels
}

// Soru ekranı: ilerleme, ders rozeti, soru, cevap alanı. İpucu fazında ipucu kartı gösterilir.
export function QuestionScreen({ session, feedback, onAnswer, onContinue, levels }: Props) {
  // Yanlış seçilen seçenekler ipucundan sonra da soluk kalsın (soru değişince sıfırlanır)
  const [tried, setTried] = useState<{ id: string; choices: string[] }>({ id: '', choices: [] })
  const lockUntil = useRef(0)
  const step = `${session.index}-${session.phase}`
  useEffect(() => {
    lockUntil.current = Math.max(lockUntil.current, Date.now() + CHANGE_LOCK_MS)
  }, [step])

  /** Kilit açıksa çalıştırır ve kilitler; kilitliyse dokunuşu yok sayar. */
  function guarded(action: () => void) {
    const now = Date.now()
    if (now < lockUntil.current) return
    lockUntil.current = now + TAP_LOCK_MS
    action()
  }

  const question = currentQuestion(session)
  if (!question) return null
  const total = session.questions.length
  const position = Math.min(session.index + 1, total)

  return (
    <>
      <div className="progress-row">
        <span className="progress-text">
          {position}/{total}
        </span>
        <div className="progress" aria-hidden="true">
          <div style={{ width: `${Math.round((session.index / total) * 100)}%` }} />
        </div>
      </div>

      {feedback && session.phase !== 'ipucu' && (
        <p className={`banner with-icon ${feedback.correct ? 'banner-ok' : 'banner-warn'}`} role="status">
          {feedback.correct && <Icon name="check" />}
          <span>{feedback.message}</span>
        </p>
      )}

      {session.phase === 'ipucu' ? (
        <HintCard question={question} hint={session.hint ?? ''} hasStep={!!session.stepQuestion} onContinue={() => guarded(onContinue)} />
      ) : (
        <>
          {session.phase === 'ara-soru' && session.hint && (
            <p className="banner banner-hint with-icon">
              <Icon name="hint" />
              <span>{session.hint}</span>
            </p>
          )}
          {/* key: soru değişince giriş alanı ve elenen seçenekler sıfırlanır */}
          <QuestionCard
            key={`${question.id}-${session.phase}`}
            question={question}
            levels={levels}
            isStep={session.phase === 'ara-soru'}
            tried={tried.id === question.id ? tried.choices : []}
            onAnswer={(given) =>
              guarded(() => {
                if (question.choices) {
                  const id = question.id
                  setTried((t) => ({ id, choices: t.id === id ? [...t.choices, given] : [given] }))
                }
                onAnswer(given)
              })
            }
          />
        </>
      )}
    </>
  )
}

function QuestionCard({
  question,
  levels,
  isStep,
  tried,
  onAnswer,
}: {
  question: Question
  levels?: StudentLevels
  isStep: boolean
  tried: string[]
  onAnswer: (given: string) => void
}) {
  const [given, setGiven] = useState('')
  const numeric = /^-?\d+$/.test(question.answer.trim())
  // Kısa seçenekler (sayı, kesir) iki sütunda büyük kutular olur
  const shortChoices = !!question.choices && question.choices.every((c) => c.length <= 6)

  function submit(e: FormEvent) {
    e.preventDefault()
    const value = given.trim()
    if (!value) return
    setGiven('')
    onAnswer(value)
  }

  return (
    <section className="card stack">
      <div className="question-top">
        <div className="question-tags">
          <SubjectBadge subject={question.subject} />
          {isStep && <span className="tag tag-step">Ara soru</span>}
          {question.review && <span className="tag tag-review">Tekrar</span>}
        </div>
        {levels && starSkillLabel(question.skill) && (
          <LevelStars
            count={starsOf(levels, question.skill)}
            size="sm"
            label={`${starSkillLabel(question.skill)}: 3 yıldızdan ${starsOf(levels, question.skill)}`}
          />
        )}
      </div>

      <p className={`question-text ${question.text.length > 60 ? 'question-long' : ''}`}>{question.text}</p>

      <SpeakButton
        wide
        auto
        label="Soruyu dinle"
        text={question.text + (question.choices ? '. Seçenekler: ' + question.choices.join(', ') + '.' : '')}
      />

      {question.choices ? (
        <div className={`choices ${shortChoices ? 'choices-grid' : ''}`}>
          {question.choices.map((choice) => (
            <button
              key={choice}
              type="button"
              className="choice"
              onClick={() => onAnswer(choice)}
              disabled={tried.includes(choice)}
            >
              {choice}
            </button>
          ))}
        </div>
      ) : (
        <form onSubmit={submit} className="stack">
          <input
            className="big-input answer-input"
            inputMode={numeric ? 'numeric' : 'text'}
            pattern={numeric ? '[0-9]*' : undefined}
            value={given}
            onChange={(e) => setGiven(e.target.value)}
            placeholder="Cevabın"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            aria-label="Cevabın"
          />
          <button type="submit" className="big" disabled={!given.trim()}>
            Kontrol et
          </button>
        </form>
      )}
    </section>
  )
}

function HintCard({
  question,
  hint,
  hasStep,
  onContinue,
}: {
  question: Question
  hint: string
  hasStep: boolean
  onContinue: () => void
}) {
  return (
    <section className="card stack hint-card" role="status">
      <div className="question-tags">
        <span className="hint-title with-icon">
          <Icon name="hint" /> İpucu
        </span>
      </div>
      <p className="hint-question">{question.text}</p>
      <p className="hint-text">{hint}</p>
      <SpeakButton wide auto label="İpucunu dinle" text={'İpucu. ' + hint} />
      <button type="button" className="big" onClick={onContinue}>
        Anladım
      </button>
      <p className="muted small center">{hasStep ? 'Önce küçük bir ara soru gelecek.' : 'Sonra soruyu tekrar dene.'}</p>
    </section>
  )
}
