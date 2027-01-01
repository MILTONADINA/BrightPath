/**
 * Feature 30 FR-071: a research route with no role list leaves RolesGuard
 * before it publishes the caller's school rows. This publishes them from the
 * same request snapshot and under the same liveness rule. The rows only narrow
 * the schools a request acts in; authority stays the research capability.
 */
import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { schoolGrantsOf } from '../auth/leaf-school-resolution.helper';
import { normalizeRole } from '../auth/app-roles';
import {
  principalLivenessFailure,
  requestAuthorizationSnapshot,
  SnapshotUnavailableError,
  type RequestAuthorizationSnapshot,
} from '../auth/request-authorization-snapshot.helper';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { scopeFromRoleRows } from '../common/organization-scope.helper';
import { isImpersonatedRequest } from '../common/request-identity';
import { PrismaService } from '../prisma/prisma.service';
import { refuseResearchImpersonation } from './research-impersonation.helper';

const EXAMINATION_SCOPE = Symbol('examination-scope');
export const ExaminationGrantScope = () => SetMetadata(EXAMINATION_SCOPE, true);

@Injectable()
export class ResearchSchoolScopeGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RoleScopedRequest>();
    const userId = request.user?.sub;
    // No rows are published for these; the handler's context refuses them
    // (impersonation with its own code, feature 77 FR-022).
    const examination =
      Reflect.getMetadata(EXAMINATION_SCOPE, context.getClass()) === true;
    if (!userId) return !examination;
    if (isImpersonatedRequest(request)) {
      // Refused here with the research-wide code where no handler would.
      if (examination) refuseResearchImpersonation(request, 'research_route');
      return true;
    }
    const snapshot = await this.snapshotFor(request);
    if (
      snapshot?.subjectId !== userId ||
      snapshot.principalTenantId !== request.user?.tenant_id
    )
      throw new ForbiddenException('Unable to verify permissions');
    if (principalLivenessFailure(snapshot))
      throw new UnauthorizedException('Account is not active');
    const rows = snapshot.roleRows.map((row) => ({
      role: normalizeRole(row.role) ?? row.role,
      organization_id: row.organization_id ?? null,
    }));
    // A complete remembered SCHOOL grant read may supply only the one verified
    // leaf. The service still requires the appointment or research capability.
    if (examination && !rows.length && snapshot.leafSchoolId) {
      const grants = schoolGrantsOf(snapshot);
      if (grants?.complete)
        for (const grant of grants.rows) {
          if (grant.organizationId === snapshot.leafSchoolId)
            rows.push({
              role: grant.role,
              organization_id: grant.organizationId,
            });
        }
    }
    request.roleRows = rows;
    request.authorizedRoleRows = rows;
    request.organizationScope = scopeFromRoleRows(rows);
    return true;
  }

  private async snapshotFor(
    request: RoleScopedRequest,
  ): Promise<RequestAuthorizationSnapshot | null> {
    try {
      return await requestAuthorizationSnapshot(this.prisma, request);
    } catch (error) {
      if (!(error instanceof SnapshotUnavailableError)) throw error;
      if (error.reason === 'subject_mismatch')
        throw new ForbiddenException('Unable to verify permissions');
      throw new ServiceUnavailableException({
        code: 'AUTHORIZATION_UNAVAILABLE',
        message: 'Unable to verify permissions. Please try again.',
      });
    }
  }
}
