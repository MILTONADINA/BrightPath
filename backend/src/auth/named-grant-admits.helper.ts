import { type Logger, SetMetadata } from '@nestjs/common';
import { isImpersonatedRequest } from '../common/request-identity';
import type { PrismaService } from '../prisma/prisma.service';
import { normalizeRole } from './app-roles';
import { schoolsWhereCapabilityHeld } from './role-grants/school-capability-holding.helper';
import {
  assertNamedSchoolsGranted,
  assertNoSuppliedTenantMismatch,
} from './role-grants/school-capability-scope.helper';
import type { RoleScopedRequest } from './roles.guard';

export const NAMED_GRANT_ADMITS_KEY = 'namedGrantAdmits';

/**
 * Feature 30 FR-073 (grant-only sender): on a route carrying this, a caller the
 * label check refuses is admitted by the stored named grant of `capability`.
 * The route MUST ask that capability again in a guard of its own.
 */
export const NamedGrantAdmits = (capability: string) =>
  SetMetadata(NAMED_GRANT_ADMITS_KEY, capability);

export interface NamedGrantAdmission {
  capability: string | undefined;
  tenantId: string | undefined;
  actorId: string;
  /** The label rows of this person in this tenant; they only ever narrow. */
  labels: readonly { role: string; organization_id: string | null }[];
}

/**
 * Admits at exactly the schools where the grant is held. `false` leaves the
 * label check's refusal standing; a named school or tenant outside the grant
 * throws.
 */
export async function admitByNamedGrant(
  prisma: PrismaService,
  request: RoleScopedRequest,
  { capability, tenantId, actorId, labels }: NamedGrantAdmission,
  logger: Pick<Logger, 'warn'>,
): Promise<boolean> {
  if (!capability || !tenantId || isImpersonatedRequest(request)) return false;
  const schools = await schoolsWhereCapabilityHeld(
    tenantId,
    capability,
    actorId,
    new Date(),
    prisma,
  );
  if (schools.length === 0) return false;
  assertNoSuppliedTenantMismatch(request, tenantId, actorId, logger);
  await assertNamedSchoolsGranted(
    prisma,
    request,
    {
      tenantId,
      principalId: actorId,
      grantedSchools: schools,
      relationshipAuthorizedParams: [],
    },
    logger,
  );
  const rows = labels
    .filter(
      (row) =>
        row.organization_id === null || schools.includes(row.organization_id),
    )
    .map((row) => ({
      role: normalizeRole(row.role) ?? row.role,
      organization_id: row.organization_id,
    }));
  const roles = rows.flatMap((row) => normalizeRole(row.role) ?? []);
  request.tenantId = tenantId;
  request.namedGrantAdmitted = true;
  request.roleRows = rows;
  request.userRoles = roles;
  request.authorizedRoleRows = rows;
  request.authorizedRoles = roles;
  request.organizationScope = { tenantWide: false, organizationIds: schools };
  return true;
}
