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
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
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

@Injectable()
export class ResearchSchoolScopeGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RoleScopedRequest>();
    const userId = request.user?.sub;
    // No rows are published for these; the handler's context refuses them
    // (impersonation with its own code, feature 77 FR-022).
    if (!userId || isImpersonatedRequest(request)) return true;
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
