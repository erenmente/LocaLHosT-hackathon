import { Icon } from './Icon'

type Props = {
  channel: number | null
  onSettings?: () => void
  /** Haftalık program varsa Programım düğmesi */
  onProgram?: () => void
}

export function Header({ channel, onSettings, onProgram }: Props) {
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
      <span className="spacer" />
      {onProgram && (
        <button type="button" className="program-button" onClick={onProgram} aria-label="Programım" title="Programım">
          <Icon name="plan" /> <span className="program-label">Programım</span>
        </button>
      )}
      {onSettings && (
        <button type="button" className="icon-button" onClick={onSettings} aria-label="Ayarlar" title="Ayarlar">
          <Icon name="settings" />
        </button>
      )}
    </header>
  )
}
