import { ForbiddenException } from '@nestjs/common';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { resolveAttendanceScope } from '../attendance/attendance-organization-scope.helper';
import { DomainException, ErrorCode } from '../common/errors';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  requestActorId,
  requestRoleScope,
  requestTenantId,
} from '../common/request-identity';
import {
  ACADEMIC_PUBLICATION_PROFILE_DENIED,
  isAcademicPublicationGranted,
  type AcademicPublicationOperation,
} from '../common/capabilities/academic-publication.capabilities';
import { PrismaService } from '../prisma/prisma.service';

/**
 * One immutable authorization snapshot per request (FR-016, INV-AUTHZ-022):
 * actor, tenant, the ADR-006 leaf school and the roles that authorized the
 * route. Every query of this feature carries `tenantId` AND `organizationId`
 * from this object; nothing is re-read from the body.
 */
export interface AcademicActor {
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
 *  2. the caller's school is resolved from the profile and role rows;
 *  3. the operation must be granted to a role the caller holds (deny-by-default).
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
  const actorId = requestActorId(req);
  const tenantId = requestTenantId(req);
  const scope = await resolveAttendanceScope(
    prisma,
    actorId,
    'A tenant is required for academic publication',
    requestRoleScope(req),
  );
  if (scope.tenantId !== tenantId) {
    throw new ForbiddenException('Tenant context mismatch');
  }
  const roles = Object.freeze([...(req.authorizedRoles ?? [])]);
  if (!isAcademicPublicationGranted(operation, roles)) {
    throw new DomainException(
      ErrorCode.ACADEMIC_CAPABILITY_NOT_GRANTED,
      'You are not authorized for this operation',
    );
  }
  return Object.freeze({
    actorId,
    tenantId,
    organizationId: scope.organizationId,
    roles,
    operation,
  });
}
