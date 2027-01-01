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
import {
  decideRelationshipRead,
  payerDelegatedInvoiceIds,
} from '../common/guards/relationship-read-decision.helper';
import { isLiveLearner } from '../common/guards/live-learner';
import { financeForbidden } from './finance-refusal';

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
      select: {
        id: true,
        organization_id: true,
        profile_id: true,
        deleted_at: true,
        current_status: true,
      },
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
    if (
      hasStudentRole &&
      student.profile_id === userId &&
      isLiveLearner(student)
    ) {
      this.narrowScope(request, student.organization_id);
      return true;
    }

    const hasParentRole = targetRows.some(
      (row) => normalizeRole(row.role) === APP_ROLES.PARENT,
    );
    if (hasParentRole) {
      // Feature 21 FR-012/FR-021 (P3 matrix P-02): the fee reads this guard
      // protects admit a live guardian-purpose relationship (learner summary,
      // unchanged) or a live payer-purpose relationship (delegated obligations
      // only). A payer who is not a guardian is therefore admitted here and
      // restricted downstream; flag OFF keeps the legacy guardian link.
      const decision = await decideRelationshipRead(this.prisma, {
        userId,
        tenantId,
        studentId,
        purposes: ['guardian', 'payer'],
      });
      if (decision.audience === 'guardian' || decision.audience === 'payer') {
        this.narrowScope(request, student.organization_id);
        request.relationshipReadAudience = decision.audience;
        if (decision.audience === 'payer') {
          request.relationshipReadInvoiceIds = await payerDelegatedInvoiceIds(
            this.prisma,
            {
              tenantId,
              userId,
              organizationId: decision.organizationId,
            },
          );
        }
        return true;
      }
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
    return financeForbidden('You cannot access this student record');
  }
}
