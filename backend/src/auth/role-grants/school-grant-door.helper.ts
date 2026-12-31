/**
 * Feature 30 FR-072c: the grant door of a route the role door refused. Only a
 * route that declares a school-grant capability has one. The one reader
 * (FR-072) decides; the request's school scope becomes exactly the schools it
 * answers. No role label is read and none is created.
 */
import { SetMetadata, type Logger } from '@nestjs/common';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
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

/** Several capabilities only where one route is opened by any of them. */
export const AdmitsSchoolGrant = (capability: string, ...others: string[]) =>
  SetMetadata(
    SCHOOL_GRANT_DOOR_KEY,
    others.length > 0 ? [capability, ...others] : capability,
  );

/** True only when the grant door, not a role row, admitted the request. */
export function isAdmittedBySchoolGrant(request: RoleScopedRequest): boolean {
  const rows = request.authorizedRoleRows ?? [];
  return rows.length > 0 && rows.every((row) => row.role === HOLDER_ROW);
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
    capability: string | readonly string[];
    secondFactorVerified: boolean;
    relationshipAuthorizedParams: readonly string[];
  },
  logger: Pick<Logger, 'warn'>,
): Promise<boolean> {
  const { tenantId } = input;
  const principalId = requestGrantPrincipalId(request);
  assertNoSuppliedTenantMismatch(request, tenantId, principalId, logger);
  const schools = await schoolsHoldingAny(prisma, principalId, input);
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

/** The step-up refusal stands only when no capability admits without it. */
async function schoolsHoldingAny(
  prisma: PrismaService,
  principalId: string,
  input: {
    tenantId: string;
    capability: string | readonly string[];
    secondFactorVerified: boolean;
  },
): Promise<string[]> {
  const schools = new Set<string>();
  let stepUp: DomainException | undefined;
  for (const capability of [input.capability].flat()) {
    try {
      const held = await schoolsHolding(
        input.tenantId,
        principalId,
        capability,
        new Date(),
        prisma,
        input.secondFactorVerified,
      );
      held.forEach((school) => schools.add(school));
    } catch (error) {
      if (!isStepUp(error)) throw error;
      stepUp = error;
    }
  }
  if (schools.size === 0 && stepUp) throw stepUp;
  return [...schools];
}

const isStepUp = (error: unknown): error is DomainException =>
  error instanceof DomainException &&
  error.code === ErrorCode.SECURITY_STEP_UP_REQUIRED;
