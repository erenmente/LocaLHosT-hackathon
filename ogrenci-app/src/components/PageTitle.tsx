// Öğretmen panelindeki sayfa başlığının karşılığı: küçük renkli üst satır + büyük başlık + açıklama.

const DATE_FORMAT = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' })

/** "20 Aralık Pazar" */
export function todayLabel(date = new Date()): string {
  return DATE_FORMAT.format(date).replace(',', '')
}

type Props = { eyebrow?: string; title: string; text?: string }

export function PageTitle({ eyebrow, title, text }: Props) {
  return (
    <div className="page-title">
      <p className="eyebrow">{eyebrow ?? todayLabel()}</p>
      <h2>{title}</h2>
      {text && <p className="muted">{text}</p>}
    </div>
  )
}
