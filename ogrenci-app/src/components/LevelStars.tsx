import { LEVEL_UP_STREAK, LEVELED_SKILLS, skillLevel, type MathOp, type StudentLevels } from '@shared/yanki/seed'
import { MATH_SKILLS } from '@shared/yanki/content/kazanimlar'
import { Icon } from './Icon'

// Öğrenci seviyesi yalnızca yıldızla gösterilir (1–3). "Düşük" ya da "başarısız" gibi etiket yok.
// Veri öğrenme motorundaki kazanım seviyelerinden okunur; burada hiçbir şey değiştirilmez.

const SHORT_LABELS: Record<MathOp, string> = { top: 'Toplama', cik: 'Çıkarma', carp: 'Çarpma', bol: 'Bölme' }

/** Seviyesi tutulan kazanımlar: dört işlem */
export const STAR_SKILLS = (Object.keys(MATH_SKILLS) as MathOp[]).map((op) => ({
  code: MATH_SKILLS[op].code,
  label: SHORT_LABELS[op],
}))

export const MAX_STARS = 3

/** Kazanımın yıldız sayısı (1–3) */
export function starsOf(levels: StudentLevels, skill: string): number {
  return skillLevel(levels, skill).difficulty
}

/** Kazanımın kısa adı; seviyesi tutulmayan kazanım için null */
export function starSkillLabel(skill: string): string | null {
  const op = LEVELED_SKILLS[skill]
  return op ? SHORT_LABELS[op] : null
}

/** Tüm dört işlem yıldızlarının toplamı (4–12) */
export function totalStars(levels: StudentLevels): number {
  return STAR_SKILLS.reduce((sum, s) => sum + starsOf(levels, s.code), 0)
}

/** Sıradaki yıldıza kaç doğru kaldı; en üstteyse 0 */
export function correctsToNextStar(levels: StudentLevels, skill: string): number {
  const s = skillLevel(levels, skill)
  if (s.difficulty >= MAX_STARS) return 0
  return Math.max(1, LEVEL_UP_STREAK - s.correctStreak)
}

type Props = { count: number; size?: 'sm' | 'md' | 'lg'; label?: string }

/** Üç yıldız; dolu olanlar sarı. Ekran okuyucu "3 yıldızdan 2" der. */
export function LevelStars({ count, size = 'md', label }: Props) {
  return (
    <span className={`level-stars level-stars-${size}`} role="img" aria-label={label ?? `${MAX_STARS} yıldızdan ${count}`}>
      {Array.from({ length: MAX_STARS }, (_, i) => (
        <Icon key={i} name="star" className={i < count ? 'lit' : undefined} />
      ))}
    </span>
  )
}
