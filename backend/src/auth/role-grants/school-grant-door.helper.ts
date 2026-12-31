/**
 * Feature 30 FR-072c: the grant door of a route the role door refused. Only a
 * route that declares a school-grant capability has one. The one reader
 * (FR-072) decides; the request's school scope becomes exactly the schools it
 * answers. No role label is read and none is created.
 */
import { SetMetadata, type Logger } from '@nestjs/common';
import { requestGrantPrincipalId } from '../../common/request-identity';
import type { PrismaService } from '../../prisma/prisma.service';
import type { RoleScopedRequest } from '../roles.guard';
import {
  assertNamedSchoolsGranted,
  assertNoSuppliedTenantMismatch,
} from './school-capability-scope.helper';
import { schoolsHolding } from './school-capability-schools.helper';

export const SCHOOL_GRANT_DOOR_KEY = 'schoolGrantDoorCapability';

/** A scope row only: it is no role, so no role test ever matches it. */
const HOLDER_ROW = 'school_capability_holder';

export const AdmitsSchoolGrant = (capability: string) =>
  SetMetadata(SCHOOL_GRANT_DOOR_KEY, capability);

/** The rows of a request that only the grant door admitted. */
export const isGrantHolderOnly = (rows: readonly { role: string }[]) =>
  rows.length > 0 && rows.every((row) => row.role === HOLDER_ROW);

/** True only when the grant door, not a role row, admitted the request. */
export function isAdmittedBySchoolGrant(request: RoleScopedRequest): boolean {
  return isGrantHolderOnly(request.authorizedRoleRows ?? []);
}

/**
 * False when no school holds the capability. Throws the step-up refusal when
 * only the second factor is missing, and not-found for a named school outside
 * the held ones.
 */
export async function admitBySchoolGrant(
  prisma: PrismaService,
  request: RoleScopedRequest,
  input: {
    tenantId: string;
    capability: string;
    secondFactorVerified: boolean;
    relationshipAuthorizedParams: readonly string[];
  },
  logger: Pick<Logger, 'warn'>,
): Promise<boolean> {
  const { tenantId, capability } = input;
  const principalId = requestGrantPrincipalId(request);
  assertNoSuppliedTenantMismatch(request, tenantId, principalId, logger);
  const schools = await schoolsHolding(
    tenantId,
    principalId,
    capability,
    new Date(),
    prisma,
    input.secondFactorVerified,
  );
  if (schools.length === 0) return false;
  await assertNamedSchoolsGranted(
    prisma,
    request,
    {
      tenantId,
      principalId,
      grantedSchools: schools,
      relationshipAuthorizedParams: input.relationshipAuthorizedParams,
    },
    logger,
  );
  request.tenantId = tenantId;
  request.authorizedRoleRows = schools.map((organization_id) => ({
    role: HOLDER_ROW,
    organization_id,
  }));
  request.organizationScope = { tenantWide: false, organizationIds: schools };
  return true;
}
