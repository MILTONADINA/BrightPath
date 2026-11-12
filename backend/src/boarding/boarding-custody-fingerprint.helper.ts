import { createHash } from 'crypto';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { boardingStudentWhere } from './boarding-organization-scope.helper';

type CustodyReader = Pick<Prisma.TransactionClient, 'student_guardians'>;

/**
 * SHA-256 digest of the custody facts a leave decision depends on: which
 * guardians are linked to the learner, their relationship, pickup permission
 * and custody rights. Only the digest is persisted on the leave request; the
 * custody truth stays owned by the identity-relationship records
 * (features/feature-06-boarding.md, Assumptions).
 *
 * Callers must hold the student row lock (lockLiveBoardingStudent) in the same
 * transaction as the comparison, so a guardian change linearizes with it.
 */
export async function computeLeaveCustodyFingerprint(
  tx: CustodyReader,
  tenantId: string,
  studentId: string,
  scope: ActorOrganizationScope,
): Promise<string> {
  const links = await tx.student_guardians.findMany({
    where: {
      tenant_id: tenantId,
      student_id: studentId,
      students: boardingStudentWhere(tenantId, scope),
    },
    select: {
      guardian_id: true,
      relationship: true,
      can_pickup: true,
      custody_rights: true,
    },
    orderBy: { guardian_id: 'asc' },
  });
  const canonical = JSON.stringify(
    links.map((link) => [
      link.guardian_id,
      link.relationship,
      link.can_pickup,
      link.custody_rights ?? null,
    ]),
  );
  return createHash('sha256').update(canonical).digest('hex');
}
