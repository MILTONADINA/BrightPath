import type { Prisma } from '@prisma/client';
import {
  GUARDIAN_PATH_PROJECTION,
  learnerPathAllowed,
} from '../identity/learner-relationship-path-narrowing.helper';

/** The migration that creates `boarding_diet_limits` (INV-CONTRACT-008). */
export const DIET_LIMIT_MIGRATION =
  '20261229224500_boarding_guardian_diet_limits.sql';

/** Guardian records one principal may hold for one learner. */
const MAX_OWN_LINKS = 20;

type AuthorityReader = Pick<
  Prisma.TransactionClient,
  | 'students'
  | 'student_guardians'
  | 'learner_relationships'
  | 'guardians'
  | 'organizations'
>;

export interface DietLimitGuardian {
  guardianId: string;
  organizationId: string;
}

/**
 * Feature 06 FR-014 DL-1: is this principal a current guardian of this live
 * learner? The guardian link decides, never a role. A link that records no
 * custody refuses, and while identity.relationships is on a live relationship
 * is needed too. The school returned is the learner's current one.
 */
export async function findCurrentDietLimitGuardian(
  db: AuthorityReader,
  tenantId: string,
  userId: string,
  studentId: string,
): Promise<DietLimitGuardian | null> {
  const learner = await db.students.findFirst({
    where: { id: studentId, tenant_id: tenantId, deleted_at: null },
    select: { organization_id: true },
  });
  if (!learner) return null;
  const links = await db.student_guardians.findMany({
    where: {
      tenant_id: tenantId,
      student_id: studentId,
      guardians: { tenant_id: tenantId, user_id: userId },
    },
    select: { guardian_id: true, custody_rights: true },
    orderBy: { guardian_id: 'asc' },
    take: MAX_OWN_LINKS,
  });
  const noCustody = links.some(
    (link) => link.custody_rights?.trim().toLowerCase() === 'none',
  );
  if (links.length === 0 || noCustody) return null;
  const allowed = await learnerPathAllowed(
    db,
    tenantId,
    [learner.organization_id],
    userId,
    studentId,
    GUARDIAN_PATH_PROJECTION,
  );
  return allowed
    ? {
        guardianId: links[0].guardian_id,
        organizationId: learner.organization_id,
      }
    : null;
}
