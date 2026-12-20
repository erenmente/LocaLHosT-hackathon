const WEEKDAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi']
const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık']

/** "2026-12-23" → { weekday: "Çarşamba", date: "23 Aralık" } (takvim günü, saat dilimi etkilemez) */
export function formatDay(key: string): { weekday: string; date: string } {
  const [y, m, d] = key.split('-').map(Number)
  const day = new Date(Date.UTC(y, m - 1, d)).getUTCDay()
  return { weekday: WEEKDAYS[day] ?? '', date: `${d} ${MONTHS[m - 1] ?? ''}` }
}
