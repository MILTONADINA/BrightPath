import { requireRequestSnapshot } from '../auth/request-authorization-snapshot.helper';
import { schoolsHolding } from '../auth/role-grants/school-capability-schools.helper';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  requestGrantPrincipalId,
  requestTenantId,
} from '../common/request-identity';
import type { PrismaService } from '../prisma/prisma.service';

/** A learner with more school records than this is answered for the first. */
const LEARNER_SCHOOL_CAP = 20;
/** The learner's own act: a relationship admits it, never a grant. */
const LEARNER_ACT = 'tertiary.attendance.qr.respond';
/** A manual signal also asks the record capability in the service (FR-010). */
const ALSO_ASKED: Readonly<Record<string, string>> = {
  'tertiary.attendance.signal.submit': 'tertiary.attendance.record.commit',
};

/** True only when this session's one snapshot proved a second factor. */
function secondFactorProven(request: object, actorId: string): boolean {
  try {
    const snapshot = requireRequestSnapshot(request);
    return (
      snapshot.subjectId === actorId && snapshot.mfa.sessionProven === true
    );
  } catch {
    return false;
  }
}

/**
 * The (capability id, school) pairs the caller holds for this operation. An
 * impersonated request is refused before any read. Empty means not held.
 */
export async function heldTertiaryAttendance(
  prisma: PrismaService,
  request: RoleScopedRequest,
  operation: string,
): Promise<{ role: string; organization_id: string }[]> {
  const actorId = requestGrantPrincipalId(request);
  const tenantId = requestTenantId(request);
  const rowsOf = (role: string, schools: readonly string[]) =>
    schools.map((organization_id) => ({ role, organization_id }));
  if (operation === LEARNER_ACT) {
    const own = await prisma.students.findMany({
      where: { tenant_id: tenantId, profile_id: actorId, deleted_at: null },
      select: { organization_id: true },
      orderBy: { id: 'asc' },
      take: LEARNER_SCHOOL_CAP,
    });
    return rowsOf(
      operation,
      own.map((row) => row.organization_id),
    );
  }
  const proven = secondFactorProven(request, actorId);
  const held = (capability: string) =>
    schoolsHolding(tenantId, actorId, capability, new Date(), prisma, proven);
  const rows = rowsOf(operation, await held(operation));
  const also = ALSO_ASKED[operation];
  if (!also || rows.length === 0) return rows;
  try {
    return [...rows, ...rowsOf(also, await held(also))];
  } catch (error) {
    if (
      error instanceof DomainException &&
      error.code === ErrorCode.SECURITY_STEP_UP_REQUIRED
    )
      return rows;
    throw error;
  }
}
