import { LEVEL_UP_STREAK, type StudentLevels } from '@shared/yanki/seed'
import { correctsToNextStar, LevelStars, MAX_STARS, STAR_SKILLS, starsOf, totalStars } from '../components/LevelStars'
import { PageTitle } from '../components/PageTitle'
import { Icon } from '../components/Icon'

type Props = {
  levels: StudentLevels
  name: string | null
  onBack: () => void
}

// Yıldızlarım: her işlemde kaç yıldız var, sıradaki yıldıza ne kaldı. Yalnızca okuma, kayıt değişmez.
export function LevelsScreen({ levels, name, onBack }: Props) {
  const total = totalStars(levels)
  const max = STAR_SKILLS.length * MAX_STARS

  return (
    <>
      <PageTitle eyebrow={name ? `${name}, harika gidiyorsun` : 'Harika gidiyorsun'} title="Yıldızlarım" />

      <section className="card summary-card stack">
        <div className="summary-head">
          <span className="step-badge step-badge-sun">
            <Icon name="star" />
          </span>
          <h2>Toplam yıldız</h2>
        </div>
        <p className="summary-total">
          <strong>{total}</strong> / {max}
        </p>
        <p className="summary-note">Art arda {LEVEL_UP_STREAK} doğru yapınca o işlemde yeni yıldız kazanırsın.</p>
      </section>

      <ul className="star-list">
        {STAR_SKILLS.map((s) => {
          const stars = starsOf(levels, s.code)
          const left = correctsToNextStar(levels, s.code)
          return (
            <li key={s.code} className="card star-row">
              <div className="star-row-main">
                <strong>{s.label}</strong>
                <span className="small muted">
                  {left === 0 ? 'Tüm yıldızları topladın!' : `Yeni yıldıza ${left} doğru kaldı`}
                </span>
              </div>
              <LevelStars count={stars} label={`${s.label}: ${MAX_STARS} yıldızdan ${stars}`} />
            </li>
          )
        })}
      </ul>

      <button type="button" className="secondary" onClick={onBack}>
        <Icon name="back" /> Geri dön
      </button>
    </>
  )
}
