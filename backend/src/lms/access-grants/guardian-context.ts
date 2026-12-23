import type { Prisma } from '@prisma/client';
import { ENROLLED_STATUSES } from '../../students/enrollment-status';
import { canonicalLmsId } from '../lms-canonical-id';
import {
  accessScope,
  unavailable,
  type AccessActor,
} from './access-governance';

export interface GuardianTarget {
  materialId: string;
  studentId: string;
  guardianUserId: string;
  purpose: string;
  projection: 'summary' | 'content';
  publicationVersion: number;
  releaseProfileVersion: string;
}
/** The ids of a target in one form: the chain key and request are built on it. */
export const canonicalGuardianTarget = <
  T extends Pick<GuardianTarget, 'materialId' | 'studentId' | 'guardianUserId'>,
>(
  target: T,
): T => ({
  ...target,
  materialId: canonicalLmsId(target.materialId),
  studentId: canonicalLmsId(target.studentId),
  guardianUserId: canonicalLmsId(target.guardianUserId),
});

export const guardianChain = (input: GuardianTarget): string =>
  JSON.stringify([
    input.materialId,
    input.studentId,
    input.guardianUserId,
    input.purpose,
  ]);

/** Revalidate relationship, current publication, profile and audience on EVERY read. */
export async function assertGuardianContext(
  tx: Prisma.TransactionClient,
  actor: AccessActor,
  input: GuardianTarget,
): Promise<void> {
  const scope = accessScope(actor);
  const profile = await tx.lms_capability_profile.findFirst({
    where: {
      ...scope,
      capability: 'materials',
      enabled: true,
      guardian_reads_enabled: true,
      release_profile_version: input.releaseProfileVersion,
    },
  });
  const material = await tx.course_materials.findFirst({
    where: {
      ...scope,
      id: input.materialId,
      publication_state: 'published',
      publication_version_no: input.publicationVersion,
    },
  });
  const relationship = await tx.student_guardians.findFirst({
    where: {
      tenant_id: actor.tenantId,
      student_id: input.studentId,
      guardians: { tenant_id: actor.tenantId, user_id: input.guardianUserId },
      students: { ...scope, deleted_at: null },
    },
  });
  if (!profile || !material || !relationship)
    unavailable('LMS.ACCESS.GUARDIAN_SCOPE_DENIED');
  const enrollment = material.class_id
    ? await tx.student_enrollments.findFirst({
        where: {
          tenant_id: actor.tenantId,
          student_id: input.studentId,
          status: { in: ENROLLED_STATUSES },
          deleted_at: null,
          class_sections: {
            tenant_id: actor.tenantId,
            class_id: material.class_id,
          },
        },
      })
    : material.course_id
      ? await tx.student_course_enrollments.findFirst({
          where: {
            tenant_id: actor.tenantId,
            student_id: input.studentId,
            course_id: material.course_id,
            status: { in: ENROLLED_STATUSES },
          },
        })
      : null;
  if (!enrollment) unavailable('LMS.ACCESS.GUARDIAN_SCOPE_DENIED');
}
