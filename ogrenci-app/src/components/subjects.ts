import type { Subject } from '@shared/yanki/seed'

export const SUBJECTS: Subject[] = ['mat', 'turkce', 'fen']

export const SUBJECT_LABELS: Record<Subject, string> = {
  mat: 'Matematik',
  turkce: 'Türkçe',
  fen: 'Fen',
}

export const SUBJECT_ICONS: Record<Subject, string> = {
  mat: '🔢',
  turkce: '📖',
  fen: '🌱',
}
