import { Icon } from './Icon'

type Props = {
  channel: number | null
  /** Demo profilindeki öğrencinin adı */
  name: string | null
  /** Toplam yıldız (dört işlem) */
  stars: number | null
  onStars?: () => void
  onSettings?: () => void
}

// Öğretmen panelindeki üst çubuğun karşılığı: beyaz şerit, solda YANKI AI, sağda öğrenci bilgisi.
export function Header({ channel, name, stars, onStars, onSettings }: Props) {
  return (
    <header className="header">
      <div className="header-inner">
        <div className="brand">
          <span className="brand-mark">
            <Icon name="logo" />
          </span>
          <h1>YANKI AI</h1>
        </div>
        <span className="spacer" />
        {channel !== null && (
          <span className="header-chip" title={name ? `${name} · Kanal ${channel}` : `Kanal ${channel}`}>
            {name ?? 'Öğrenci'}
          </span>
        )}
        {stars !== null && onStars && (
          <button type="button" className="header-stars" onClick={onStars} aria-label={`Yıldızlarım: ${stars} yıldız`}>
            <Icon name="star" className="lit" /> {stars}
          </button>
        )}
        {onSettings && (
          <button type="button" className="icon-button header-settings" onClick={onSettings} aria-label="Ayarlar" title="Ayarlar">
            <Icon name="settings" />
          </button>
        )}
      </div>
    </header>
  )
}
