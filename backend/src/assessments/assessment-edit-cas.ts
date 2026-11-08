import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

type AssessmentWriteClient = Pick<PrismaService, 'assessments'>;

/**
 * The (class_section_id, subject_id) pair the caller was actually authorized
 * against. Authorization runs on a snapshot read some time before the write, so
 * the write must re-assert that pair or an admin reassigning the assessment in
 * between silently converts an authorized edit into an unauthorized one.
 */
export interface AuthorizedAssessmentScope {
  class_section_id: string | null;
  subject_id: string | null;
}

/**
 * Atomically mutate only while the persisted assessment is still editable.
 * `expectedStatus` (when given) is the source status a status change in `data`
 * was validated against; the write is a compare-and-set on it (INV-AUTHZ-023).
 */
export async function updateUnreleasedAssessment(
  prisma: AssessmentWriteClient,
  id: string,
  tenantId: string,
  data: Prisma.assessmentsUncheckedUpdateManyInput,
  authorizedScope?: AuthorizedAssessmentScope,
  expectedStatus?: string | null,
) {
  const [updated] = await prisma.assessments.updateManyAndReturn({
    where: {
      id,
      tenant_id: tenantId,
      OR: [{ status: null }, { status: { notIn: ['released', 'verified'] } }],
      // Bind the write to the scope authorization actually saw. Status alone is
      // not enough: a reassignment leaves the assessment in `draft`, so a stale
      // authorized write still matched and mutated an assessment the caller no
      // longer manages.
      ...(authorizedScope
        ? {
            class_section_id: authorizedScope.class_section_id,
            subject_id: authorizedScope.subject_id,
          }
        : {}),
      ...(expectedStatus !== undefined ? { status: expectedStatus } : {}),
    },
    data,
  });
  if (!updated) {
    if (expectedStatus !== undefined) {
      const latest = await prisma.assessments.findFirst({
        where: { id, tenant_id: tenantId },
        select: { status: true },
      });
      if (latest && (latest.status ?? null) !== expectedStatus) {
        throw new ConflictException(
          'Assessment status changed concurrently; please retry',
        );
      }
    }
    // Distinguish the two misses, but only on the (rare) failure path: telling
    // a teacher "released or verified" when the real cause was a reassignment
    // sends them to fix the wrong thing.
    if (authorizedScope) {
      const current = await prisma.assessments.findFirst({
        where: { id, tenant_id: tenantId },
        select: { class_section_id: true, subject_id: true },
      });
      if (
        current &&
        (current.class_section_id !== authorizedScope.class_section_id ||
          current.subject_id !== authorizedScope.subject_id)
      ) {
        throw new ConflictException(
          'This assessment was reassigned to a different class or subject while you were editing it. Reload and try again.',
        );
      }
    }
    throw new BadRequestException(
      'Cannot update a released or verified assessment',
    );
  }
  return updated;
}
