import type { Topic } from '@shared/yanki/topics'
import { SUBJECT_ICONS, SUBJECT_LABELS } from '../components/subjects'
import { Icon } from '../components/Icon'
import { SpeakButton } from '../components/SpeakButton'

type Props = {
  topic: Topic
  /** Yarım bir plan/ders varsa ona dönüş */
  onBackToPlan?: () => void
  onListen: () => void
}

// D paketi: yalnızca konu anlatımı. Soru yok, ilerleme ve günlük plan değişmez.
export function TopicScreen({ topic, onBackToPlan, onListen }: Props) {
  return (
    <section className="card stack">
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
      {onBackToPlan && (
        <button type="button" className="big" onClick={onBackToPlan}>
          Planıma dön
        </button>
      )}
      <button type="button" className={onBackToPlan ? 'secondary' : 'big'} onClick={onListen}>
        <Icon name="radio" /> Yeni yayın dinle
      </button>
    </section>
  )
}
