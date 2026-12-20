import { useState } from 'react'
import { DEMO_PROFILES } from '../state/profiles'
import { ChannelForm } from '../components/ChannelForm'
import { Icon } from '../components/Icon'
import { getAutoRead, setAutoRead } from '../audio/prefs'

type Props = {
  channel: number | null
  profileId: string | null
  onChannel: (channel: number) => void
  onProfile: (id: string) => void
  onReset: () => void
  onListen: () => void
  onClose: () => void
}

// A9 ayarlar: kanal değiştir, yeni yayın dinle, demo profili seç, ilerlemeyi sıfırla (onaylı).
export function SettingsScreen({ channel, profileId, onChannel, onProfile, onReset, onListen, onClose }: Props) {
  const [confirmReset, setConfirmReset] = useState(false)
  const [autoRead, setAutoReadState] = useState(getAutoRead)
  const [done, setDoneText] = useState('')
  // Bildirim üstte görünür; ekran aşağı kaydırılmışsa başa dön
  function setDone(text: string) {
    setDoneText(text)
    window.scrollTo({ top: 0 })
  }

  return (
    <>
      <h2 className="with-icon settings-title">
        <Icon name="settings" /> Ayarlar
      </h2>
      {done && (
        <p className="banner banner-ok with-icon" role="status">
          <Icon name="check" />
          <span>{done}</span>
        </p>
      )}

      <section className="card stack">
        <h2>Yayın</h2>
        <p className="muted small">Yarım kalan plan silinmez; dinleme ekranından "Plana dön" ile geri gelirsin.</p>
        <button type="button" onClick={onListen}>
          <Icon name="radio" /> Yeni yayın dinle
        </button>
      </section>

      <section className="card stack">
        <h2>Sesli okuma</h2>
        <p className="muted small">Açıksa her soru ve ipucu ekrana gelince kendiliğinden okunur. Kapalıyken "Soruyu dinle" düğmesine bas.</p>
        <button
          type="button"
          className={`toggle ${autoRead ? 'toggle-on' : ''}`}
          role="switch"
          aria-checked={autoRead}
          onClick={() => {
            setAutoRead(!autoRead)
            setAutoReadState(!autoRead)
          }}
        >
          <span>Soruları otomatik oku</span>
          <span className="toggle-track" aria-hidden="true">
            <span className="toggle-thumb" />
          </span>
        </button>
      </section>

      <section className="card stack">
        <h2>Kanal</h2>
        <ChannelForm
          initial={channel}
          submitLabel="Kanalı kaydet"
          onSave={(c) => {
            onChannel(c)
            setDone(`Kanal ${c} kaydedildi.`)
          }}
        />
      </section>

      <section className="card stack">
        <h2>Demo profili</h2>
        <p className="muted small">Profil seçince bugünkü plan silinir, ilerleme o profile göre ayarlanır.</p>
        {DEMO_PROFILES.map((p) => (
          <button
            key={p.id}
            type="button"
            className={`profile ${profileId === p.id ? 'profile-active' : ''}`}
            onClick={() => {
              onProfile(p.id)
              setDone(`${p.label} yüklendi.`)
            }}
          >
            <strong className="with-icon">
              {profileId === p.id && <Icon name="check" />}
              {p.label}
            </strong>
            <span className="small">{p.description}</span>
          </button>
        ))}
      </section>

      <section className="card stack">
        <h2>İlerleme</h2>
        {confirmReset ? (
          <>
            <p className="error">Tüm ilerleme ve bugünkü plan silinecek. Emin misin?</p>
            <button
              type="button"
              className="danger"
              onClick={() => {
                onReset()
                setConfirmReset(false)
                setDone('İlerleme sıfırlandı.')
              }}
            >
              Evet, sıfırla
            </button>
            <button type="button" className="secondary" onClick={() => setConfirmReset(false)}>
              Vazgeç
            </button>
          </>
        ) : (
          <button type="button" className="secondary" onClick={() => setConfirmReset(true)}>
            İlerlemeyi sıfırla
          </button>
        )}
      </section>

      <button type="button" className="big" onClick={onClose}>
        Geri dön
      </button>
    </>
  )
}
