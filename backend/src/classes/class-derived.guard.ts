/**
 * Feature 31 FR-005.b: a class derived from a cohort is edited only for its
 * teacher and room; the rest comes from the cohort version, by superseding it.
 */
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/** The only fields the class routes may set on a derived class. */
const DERIVED_EDITABLE: ReadonlySet<string> = new Set([
  'class_teacher_id',
  'room_number',
]);

export function refuseDerivedClassChange(): never {
  throw new DomainException(
    ErrorCode.CLASS_FROM_COHORT_READ_ONLY,
    'This class comes from a cohort. Set its teacher or room here; change the rest by superseding the cohort.',
  );
}

/**
 * The fields to write on a derived class. A form sends the whole class back, so
 * an unchanged value passes; a changed value of anything but the teacher or room
 * is refused. Only those two are written, so a supersede committed in between is
 * never written over.
 */
export function derivedClassEdit<T extends object>(
  stored: object,
  data: T,
): T {
  const current = stored as Record<string, unknown>;
  const edit: Record<string, unknown> = {};
  for (const [field, value] of Object.entries(data)) {
    if (value === undefined) continue;
    if (DERIVED_EDITABLE.has(field)) edit[field] = value;
    else if (value !== current[field]) refuseDerivedClassChange();
  }
  return edit as T;
}
