import {
  type AcademicWriteAuthority,
  academicWriteAuthority,
} from './academic-write-authority.helper';
import { ForbiddenException } from '@nestjs/common';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { resolveAttendanceScope } from '../attendance/attendance-organization-scope.helper';
import { DomainException, ErrorCode } from '../common/errors';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  requestGrantPrincipalId,
  requestTenantId,
} from '../common/request-identity';
import {
  ACADEMIC_PUBLICATION_PROFILE_DENIED,
  type AcademicPublicationOperation,
} from '../common/capabilities/academic-publication.capabilities';
import { academicPublicationListACapabilities } from '../auth/role-grants/role-grant-module-adapters';
import {
  grantSchools,
  grantsAt,
  schoolCapabilityGrants,
} from '../auth/role-grants/school-capability-grants.helper';
import { PrismaService } from '../prisma/prisma.service';

/**
 * One immutable authorization snapshot per request (FR-016, INV-AUTHZ-022):
 * actor, tenant, the ADR-006 leaf school and the roles that authorized the
 * route. Every query of this feature carries `tenantId` AND `organizationId`
 * from this object; nothing is re-read from the body.
 */
export interface AcademicActor extends AcademicWriteAuthority {
  readonly actorId: string;
  readonly tenantId: string;
  readonly organizationId: string;
  readonly roles: readonly string[];
  readonly operation: AcademicPublicationOperation;
}

export type AcademicPublicationRequest = AuthenticatedRequest & {
  organizationScope?: ActorOrganizationScope;
};

/**
 * Admit one operation for one request, before any domain read:
 *  1. profile-denied operations answer RELEASE.OPERATION.DISABLED (O-53-4);
 *  2. OWNER-GRANT-001: one of the operation's list A capabilities must be held
 *     through a CURRENT role grant (grant store only; no user_roles label is
 *     read); a supporting read admits the grant of the duty that produces it;
 *  3. the caller's school is resolved from the profile among the granted
 *     schools only, and `roles` are the grant roles held at that school.
 */
export async function admitAcademicOperation(
  prisma: PrismaService,
  req: AcademicPublicationRequest,
  operation: AcademicPublicationOperation,
): Promise<AcademicActor> {
  if (ACADEMIC_PUBLICATION_PROFILE_DENIED.has(operation)) {
    throw new DomainException(
      ErrorCode.RELEASE_OPERATION_DISABLED,
      'This operation is not enabled',
    );
  }
  // Grants are never read for an impersonated subject (FR-016): 403.
  const actorId = requestGrantPrincipalId(req);
  const tenantId = requestTenantId(req);
  const capabilities = academicPublicationListACapabilities(operation);
  const grants =
    capabilities.length > 0
      ? await schoolCapabilityGrants(prisma, {
          tenantId,
          principalId: actorId,
          capabilities,
        })
      : [];
  if (grants.length === 0) throw notGranted();
  const scope = await resolveAttendanceScope(
    prisma,
    actorId,
    'A tenant is required for academic publication',
    { tenantWide: false, organizationIds: grantSchools(grants) },
  );
  if (scope.tenantId !== tenantId) {
    throw new ForbiddenException('Tenant context mismatch');
  }
  const roles = Object.freeze([
    ...new Set(grantsAt(grants, scope.organizationId).map((g) => g.role)),
  ]);
  if (roles.length === 0) throw notGranted();
  return Object.freeze({
    actorId,
    tenantId,
    organizationId: scope.organizationId,
    roles,
    operation,
    requireWriteGrant: academicWriteAuthority(
      { actorId, tenantId, organizationId: scope.organizationId },
      capabilities,
      req.user.sessionId ?? null,
    ),
  });
}

function notGranted(): DomainException {
  return new DomainException(
    ErrorCode.ACADEMIC_CAPABILITY_NOT_GRANTED,
    'You are not authorized for this operation',
  );
}
