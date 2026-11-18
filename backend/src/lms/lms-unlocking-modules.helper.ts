import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { LmsTx } from './lms-discussion-contribution.port';

export function lmsModuleInvalid(): never {
  throw new DomainException(
    ErrorCode.LMS_PREREQUISITE_MODULE_INVALID,
    'A referenced module or version does not belong to this course.',
  );
}

export function lmsUnlockingIntentConflict(): never {
  throw new DomainException(
    ErrorCode.LMS_DISCUSSION_INTENT_CONFLICT,
    'This intent was already used for a different request.',
  );
}

/**
 * Every module must be a live unit (course_units) of the course in the
 * caller's tenant. Courses carry no school column, so the graph itself is
 * scoped by the capability school the caller names (see open questions).
 */
export async function assertLmsCourseModules(
  tx: LmsTx,
  tenantId: string,
  courseId: string,
  ids: Set<string>,
): Promise<void> {
  const course = await tx.courses.findFirst({
    where: { id: courseId, tenant_id: tenantId },
    select: { id: true },
  });
  if (!course) lmsModuleInvalid();
  if (ids.size === 0) return;
  const found = await tx.course_units.count({
    where: {
      tenant_id: tenantId,
      course_id: courseId,
      deleted_at: null,
      id: { in: [...ids] },
    },
  });
  if (found !== ids.size) lmsModuleInvalid();
}
