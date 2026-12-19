import { useState, type FormEvent } from 'react'

type Props = {
  initial: number | null
  submitLabel: string
  onSave: (channel: number) => void
}

// Kanal numarası: öğretmenin söylediği 1–255 arası sayı. Başka sınıfın yayını bu sayıyla ayrılır.
export function ChannelForm({ initial, submitLabel, onSave }: Props) {
  const [value, setValue] = useState(initial === null ? '' : String(initial))
  const channel = Number(value)
  const valid = /^\d{1,3}$/.test(value) && channel >= 1 && channel <= 255

  function submit(e: FormEvent) {
    e.preventDefault()
    if (valid) onSave(channel)
  }

  return (
    <form onSubmit={submit} className="stack">
      <label htmlFor="channel" className="label">
        Kanal numarası
      </label>
      <input
        id="channel"
        className="big-input"
        inputMode="numeric"
        pattern="[0-9]*"
        maxLength={3}
        value={value}
        onChange={(e) => setValue(e.target.value.replace(/\D/g, ''))}
        placeholder="örn. 7"
        autoComplete="off"
      />
      {value !== '' && !valid && <p className="error">1 ile 255 arasında bir sayı yaz.</p>}
      <button type="submit" disabled={!valid}>
        {submitLabel}
      </button>
    </form>
  )
}
