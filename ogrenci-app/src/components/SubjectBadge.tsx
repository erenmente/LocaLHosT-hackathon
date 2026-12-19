import type { Subject } from '@shared/yanki/seed'
import { SUBJECT_ICONS, SUBJECT_LABELS } from './subjects'

export function SubjectBadge({ subject }: { subject: Subject }) {
  return (
    <span className={`badge badge-${subject}`}>
      <span aria-hidden="true">{SUBJECT_ICONS[subject]}</span> {SUBJECT_LABELS[subject]}
    </span>
  )
}
