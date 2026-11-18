import { createHash } from 'crypto';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { readCompleteSet } from '../common/complete-read.helper';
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
  // A fingerprint over a partial guardian set would be a wrong digest, so the
  // whole set is walked (INV-TRUTH-004); the unique (student, guardian) key
  // keeps the order identical to the former single read.
  const links = await readCompleteSet(
    'learner custody links',
    (take, cursorId) =>
      tx.student_guardians.findMany({
        where: {
          tenant_id: tenantId,
          student_id: studentId,
          students: boardingStudentWhere(tenantId, scope),
        },
        select: {
          id: true,
          guardian_id: true,
          relationship: true,
          can_pickup: true,
          custody_rights: true,
        },
        orderBy: [{ guardian_id: 'asc' }, { id: 'asc' }],
        take,
        ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
      }),
    { pageSize: 500, ceiling: 5000 },
  );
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
