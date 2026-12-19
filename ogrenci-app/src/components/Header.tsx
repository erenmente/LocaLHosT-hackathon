import { Icon } from './Icon'

type Props = {
  channel: number | null
  onSettings?: () => void
}

export function Header({ channel, onSettings }: Props) {
  return (
    <header className="header">
      <div className="brand">
        <span className="brand-mark">
          <Icon name="logo" />
        </span>
        <div>
          <h1>YANKI</h1>
          {channel !== null && <p className="header-channel">Kanal {channel}</p>}
        </div>
      </div>
      {onSettings && (
        <button type="button" className="icon-button" onClick={onSettings} aria-label="Ayarlar" title="Ayarlar">
          <Icon name="settings" />
        </button>
      )}
    </header>
  )
}
