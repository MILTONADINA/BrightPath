import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { APP_ROLES, normalizeRole } from '../auth/app-roles';
import type { RoleScopedRequest } from '../auth/roles.guard';
import type { ActorRoleRow } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { studentOrganizationWhere } from './finance-organization-scope.helper';

export const FINANCE_STUDENT_RECORD_ROLES = [
  APP_ROLES.ADMIN,
  APP_ROLES.FINANCE,
  APP_ROLES.BURSAR,
  APP_ROLES.STUDENT,
  APP_ROLES.PARENT,
] as const;

const FINANCE_STAFF_RECORD_ROLES = new Set<string>([
  APP_ROLES.ADMIN,
  APP_ROLES.FINANCE,
  APP_ROLES.BURSAR,
]);

/**
 * Authorizes one finance student record without collapsing relationship roles
 * and staff roles from different schools into one tenant-wide capability.
 */
@Injectable()
export class FinanceStudentRecordGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RoleScopedRequest>();
    const userId = request.user?.sub;
    const tenantId = request.user?.tenant_id;
    const studentId = request.params?.studentId;
    const roleRows = request.authorizedRoleRows;
    if (!userId || !tenantId || !studentId || !roleRows?.length) {
      throw this.denied();
    }

    const student = await this.prisma.students.findFirst({
      where: {
        id: studentId,
        ...studentOrganizationWhere(undefined, tenantId),
      },
      select: { id: true, organization_id: true, profile_id: true },
    });
    if (!student) throw this.denied();

    const targetRows = roleRows.filter((row) =>
      this.rowCoversTarget(row, student.organization_id),
    );
    if (targetRows.some((row) => this.isStaffRole(row.role))) {
      this.narrowScope(request, student.organization_id);
      return true;
    }

    const hasStudentRole = targetRows.some(
      (row) => normalizeRole(row.role) === APP_ROLES.STUDENT,
    );
    if (hasStudentRole && student.profile_id === userId) {
      this.narrowScope(request, student.organization_id);
      return true;
    }

    const hasParentRole = targetRows.some(
      (row) => normalizeRole(row.role) === APP_ROLES.PARENT,
    );
    if (
      hasParentRole &&
      (await this.isLinkedParent(userId, tenantId, studentId))
    ) {
      this.narrowScope(request, student.organization_id);
      return true;
    }

    throw this.denied();
  }

  private rowCoversTarget(row: ActorRoleRow, organizationId: string): boolean {
    return (
      row.organization_id == null || row.organization_id === organizationId
    );
  }

  private isStaffRole(role: string): boolean {
    const normalized = normalizeRole(role);
    return normalized !== null && FINANCE_STAFF_RECORD_ROLES.has(normalized);
  }

  private async isLinkedParent(
    userId: string,
    tenantId: string,
    studentId: string,
  ): Promise<boolean> {
    const guardian = await this.prisma.guardians.findFirst({
      where: {
        user_id: userId,
        tenant_id: tenantId,
        student_guardians: {
          some: { student_id: studentId, tenant_id: tenantId },
        },
      },
      select: { id: true },
    });
    return guardian !== null;
  }

  private narrowScope(
    request: RoleScopedRequest,
    organizationId: string,
  ): void {
    request.organizationScope = {
      tenantWide: false,
      organizationIds: [organizationId],
    };
  }

  private denied(): ForbiddenException {
    return new ForbiddenException('You cannot access this student record');
  }
}
