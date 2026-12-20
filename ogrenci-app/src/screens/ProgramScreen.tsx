import { findTopic } from '@shared/yanki/topics'
import { topicSupport, weeklyDayStatus, type WeeklyProgram } from '@shared/yanki/seed'
import { weeklyDayDate, weeklyDayIndex } from '@shared/yanki/weekly'
import { dayState, programProgress, suggestDay, type DayState } from '../state/weekly'
import { ShareCard } from '../components/ShareCard'
import { SUBJECT_ICONS, SUBJECT_LABELS } from '../components/subjects'
import { Icon } from '../components/Icon'
import { formatDay } from '../components/dates'

const STATE_LABEL: Record<DayState, string> = {
  tamam: 'Tamamlandı',
  devam: 'Devam ediyor',
  bugun: 'Bugün',
  gecmis: 'Yapılmadı',
  bekliyor: 'Bekliyor',
}
const STATE_MARK: Record<DayState, string> = { tamam: '✓', devam: '▶', bugun: '▶', gecmis: '○', bekliyor: '○' }

type Props = {
  program: WeeklyProgram
  /** Cihaza gelen orijinal paket (paylaşım için) */
  shareRaw: string | null
  programs: WeeklyProgram[]
  today: string
  notice: { title: string; text: string } | null
  onOpenDay: (dayIndex: number) => void
  onSelectProgram: (id: string) => void
  onListen: () => void
}

// Haftalık programım: gün kartları, haftalık ilerleme, bugünkü ders, sesle paylaşma.
export function ProgramScreen({ program, shareRaw, programs, today, notice, onOpenDay, onSelectProgram, onListen }: Props) {
  const suggestion = suggestDay(program, today)
  const todayIndex = weeklyDayIndex(program.packet, today)
  const progress = programProgress(program)
  const percent = Math.round((progress.done / progress.total) * 100)
  const lastDate = weeklyDayDate(program.packet, program.packet.days.length - 1)

  return (
    <>
      {notice && (
        <section className="banner banner-ok with-icon" role="status">
          <Icon name="check" />
          <span>
            <strong className="block">{notice.title}</strong>
            {notice.text}
          </span>
        </section>
      )}

      <section className="card stack">
        <div className="plan-head">
          <p className="hero-icon">
            <Icon name="plan" />
          </p>
          <div>
            <h2>Haftalık Programım</h2>
            <p className="muted small">
              {formatDay(program.packet.startDate).date} – {formatDay(lastDate).date} · {progress.total} gün
            </p>
          </div>
        </div>

        <div className="progress-row" aria-label={`İlerleme: ${progress.done}/${progress.total} gün`}>
          <span className="progress-text">
            {progress.done}/{progress.total}
          </span>
          <div className="progress" aria-hidden="true">
            <div style={{ width: `${percent}%` }} />
          </div>
        </div>
        <p className="muted small">İlerleme: {progress.done}/{progress.total} gün</p>

        {suggestion.when === 'once' && (
          <p className="banner banner-info">Program {formatDay(program.packet.startDate).date} günü başlıyor. İstersen şimdiden başlayabilirsin.</p>
        )}
        {suggestion.when === 'sonra' && suggestion.index === null && (
          <p className="banner banner-ok">Programın hepsini bitirdin! İstediğin günü tekrar çalışabilirsin.</p>
        )}

        {suggestion.index !== null && (
          <button type="button" className="big" onClick={() => onOpenDay(suggestion.index!)}>
            {weeklyDayStatus(program, suggestion.index).answered > 0 ? 'Derse devam et' : suggestion.index === todayIndex ? 'Bugünkü derse başla' : 'Sıradaki derse başla'}
          </button>
        )}
      </section>

      <ol className="day-list">
        {program.packet.days.map((day, i) => {
          const topic = findTopic(day.topic)
          const support = topicSupport(day.topic)
          const status = weeklyDayStatus(program, i)
          const state = dayState(program, i, today, suggestion.index)
          const when = formatDay(weeklyDayDate(program.packet, i))
          const subject = topic?.subject ?? support?.subject ?? 'mat'
          return (
            <li key={i}>
              <button type="button" className={`day-card day-${state} plan-${subject}`} onClick={() => onOpenDay(i)}>
                <span className="day-mark" aria-hidden="true">
                  {STATE_MARK[state]}
                </span>
                <span className="day-body">
                  <span className="day-top">
                    <strong>{when.weekday}</strong>
                    <span className="small">{when.date}</span>
                  </span>
                  <span className="day-subject">
                    <Icon name={SUBJECT_ICONS[subject]} /> {SUBJECT_LABELS[subject]}
                  </span>
                  <span className="day-topic">{topic?.title ?? support?.title ?? `Konu ${day.topic}`}</span>
                  <span className="day-meta small">
                    {status.total > 0
                      ? `${status.total} soru · ${status.answered}/${status.total} çözüldü`
                      : status.read
                        ? 'Okuma dersi · okundu'
                        : 'Okuma dersi'}
                  </span>
                </span>
                <span className={`day-state tag state-${state}`}>{STATE_LABEL[state]}</span>
              </button>
            </li>
          )
        })}
      </ol>

      <ShareCard
        raw={shareRaw}
        channel={program.packet.channel}
        title="Programı sesle paylaş"
        what="Yalnızca program gider; cevapların ve ilerlemen gitmez. Arkadaşın programı kendi geçmişiyle açar."
        doneMessage="Yayın bitti. Arkadaşının telefonu programı aldıysa hazır."
      />

      {programs.length > 1 && (
        <section className="card stack">
          <h2>Önceki programlar</h2>
          <p className="muted small">Eski programların ve ilerlemen silinmedi.</p>
          {programs
            .filter((p) => p.id !== program.id)
            .map((p) => {
              const pr = programProgress(p)
              return (
                <button key={p.id} type="button" className="secondary" onClick={() => onSelectProgram(p.id)}>
                  {formatDay(p.packet.startDate).date} programı · {pr.done}/{pr.total} gün
                </button>
              )
            })}
        </section>
      )}

      <button type="button" className="secondary" onClick={onListen}>
        <Icon name="radio" /> Yeni yayın dinle
      </button>
    </>
  )
}
