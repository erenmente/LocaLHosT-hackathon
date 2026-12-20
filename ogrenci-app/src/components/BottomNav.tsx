import { Icon, type IconName } from './Icon'

export type Tab = 'bugun' | 'dinle' | 'program' | 'yildiz'

type Props = {
  active: Tab | null
  hasProgram: boolean
  onSelect: (tab: Tab) => void
}

const TABS: { id: Tab; label: string; icon: IconName }[] = [
  { id: 'bugun', label: 'Bugün', icon: 'check' },
  { id: 'dinle', label: 'Dinle', icon: 'mic' },
  { id: 'program', label: 'Programım', icon: 'plan' },
  { id: 'yildiz', label: 'Yıldızlarım', icon: 'star' },
]

// Alt menü: her ekrandan tek dokunuşla ana bölümlere geçiş. Büyük ikon + yazı, çocuk parmağına uygun.
export function BottomNav({ active, hasProgram, onSelect }: Props) {
  const tabs = hasProgram ? TABS : TABS.filter((t) => t.id !== 'program')
  return (
    <nav className="bottom-nav" aria-label="Ana menü">
      <div className="bottom-nav-inner">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`nav-tab ${active === t.id ? 'nav-tab-active' : ''}`}
            aria-current={active === t.id ? 'page' : undefined}
            onClick={() => onSelect(t.id)}
          >
            <Icon name={t.icon} className={t.id === 'yildiz' ? 'nav-star' : undefined} />
            <span>{t.label}</span>
          </button>
        ))}
      </div>
    </nav>
  )
}
