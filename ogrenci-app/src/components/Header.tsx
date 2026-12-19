type Props = {
  channel: number | null
  onSettings?: () => void
}

export function Header({ channel, onSettings }: Props) {
  return (
    <header className="header">
      <div>
        <h1>YANKI</h1>
        {channel !== null && <p className="header-channel">Kanal {channel}</p>}
      </div>
      {onSettings && (
        <button type="button" className="icon-button" onClick={onSettings} aria-label="Ayarlar" title="Ayarlar">
          ⚙
        </button>
      )}
    </header>
  )
}
