import type { Subject } from '@shared/yanki/seed'
import { Icon } from './Icon'
import { SUBJECT_ICONS, SUBJECT_LABELS } from './subjects'

export function SubjectBadge({ subject }: { subject: Subject }) {
  return (
    <span className={`badge badge-${subject}`}>
      <Icon name={SUBJECT_ICONS[subject]} /> {SUBJECT_LABELS[subject]}
    </span>
  )
}
