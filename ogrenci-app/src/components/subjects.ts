import type { Subject } from '@shared/yanki/seed'
import type { IconName } from './Icon'

export const SUBJECTS: Subject[] = ['mat', 'turkce', 'fen']

export const SUBJECT_LABELS: Record<Subject, string> = {
  mat: 'Matematik',
  turkce: 'Türkçe',
  fen: 'Fen',
}

export const SUBJECT_ICONS: Record<Subject, IconName> = {
  mat: 'math',
  turkce: 'book',
  fen: 'leaf',
}
