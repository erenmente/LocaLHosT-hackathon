import { ChannelForm } from '../components/ChannelForm'
import { Icon } from '../components/Icon'

// İlk açılış: yalnızca kanal numarası. İsim sorulmaz, hiçbir şey telefondan dışarı çıkmaz.
export function ChannelScreen({ onSave }: { onSave: (channel: number) => void }) {
  return (
    <section className="card stack">
      <p className="hero-icon">
        <Icon name="radio" />
      </p>
      <h2>Hoş geldin!</h2>
      <p>Öğretmenin sana bir <strong>kanal numarası</strong> söyledi. O numarayı buraya yaz.</p>
      <ChannelForm initial={null} submitLabel="Kaydet ve devam et" onSave={onSave} />
      <p className="muted small">Numarayı sonra sağ üstteki Ayarlar düğmesinden değiştirebilirsin.</p>
    </section>
  )
}
