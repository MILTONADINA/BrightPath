import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * FR-017 reviewer conflict. A self-declared "clear" is not evidence: the check
 * reads the append-only declarations bound to the exact registration plus the
 * structural candidate conflict (the reviewer is the examined learner). Fuller
 * relationship graphs have no source yet and are recorded as a spec gap.
 */
export async function assertNoReviewerConflict(
  prisma: PrismaService,
  tenantId: string,
  registrationId: string,
  actorUserId: string,
): Promise<void> {
  const declared = await prisma.university_exam_conflict_declarations.findFirst(
    {
      where: {
        tenant_id: tenantId,
        registration_id: registrationId,
        declared_user_id: actorUserId,
      },
      select: { id: true },
    },
  );
  const registration = await prisma.university_exam_registrations.findFirst({
    where: { id: registrationId, tenant_id: tenantId },
    select: { student_id: true },
  });
  const candidate = registration?.student_id
    ? await prisma.students.findFirst({
        where: {
          id: registration.student_id,
          tenant_id: tenantId,
          profile_id: actorUserId,
        },
        select: { id: true },
      })
    : null;
  if (!declared && !candidate) return;
  await prisma.security_audit_log.create({
    data: {
      tenant_id: tenantId,
      user_id: actorUserId,
      event_type: 'university.exam_mark.conflict_refused',
      severity: 'warning',
      description: 'Reviewer conflict refused a result approval',
      metadata: { basis: declared ? 'declaration' : 'candidate' },
    },
  });
  throw new DomainException(
    ErrorCode.AUTH_ROLE_INSUFFICIENT,
    'A conflicted reviewer cannot approve this result',
  );
}
