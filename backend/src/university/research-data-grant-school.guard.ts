/**
 * Feature 30 FR-100: runs after ResearchSchoolScopeGuard on the data grant
 * routes. A staff member holding only a stored grant has no user_roles row, so
 * a live staff role grant at the project's school adds that one school (FR-073).
 * It names no authority: research.grant.issue is still asked by the service.
 */
import {
  CanActivate,
  ExecutionContext,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { isStaffMemberOfSchool } from '../auth/role-grants/school-capability-holding.helper';
import { STAFF_GRANT_ROW } from '../auth/role-grants/staff-grant-route';
import { scopeFromRoleRows } from '../common/organization-scope.helper';
import { isImpersonatedRequest } from '../common/request-identity';
import { PrismaService } from '../prisma/prisma.service';
import { loadResearchProjectInScope } from './university-research-project-scope.helper';

@Injectable()
export class ResearchDataGrantSchoolGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<RoleScopedRequest & { params: { id?: string } }>();
    const { sub: userId, tenant_id: tenantId } = request.user ?? {};
    const projectId = request.params.id;
    // Refused later: a support session by the handler, a bad id by its pipe.
    if (isImpersonatedRequest(request) || !userId || !tenantId) return true;
    if (!projectId || !UUID.test(projectId)) return true;
    const school = await this.projectSchool(tenantId, projectId);
    if (
      !school ||
      !(await isStaffMemberOfSchool(
        tenantId,
        school,
        userId,
        new Date(),
        this.prisma,
      ))
    )
      return true;
    const rows = [
      ...(request.authorizedRoleRows ?? []),
      { role: STAFF_GRANT_ROW, organization_id: school },
    ];
    request.authorizedRoleRows = rows;
    request.organizationScope = scopeFromRoleRows(rows);
    return true;
  }

  /** The project's school inside the tenant; none is left to the handler. */
  private async projectSchool(
    tenantId: string,
    projectId: string,
  ): Promise<string | null> {
    try {
      const project = await loadResearchProjectInScope(
        this.prisma,
        tenantId,
        { tenantWide: true, organizationIds: [] },
        projectId,
      );
      return project.organizationId;
    } catch (error) {
      if (error instanceof NotFoundException) return null;
      throw error;
    }
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
