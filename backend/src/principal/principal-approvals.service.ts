import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { managedLeaves } from '../common/leaf-scope.helper';
import { FeatureFlagsService } from '../feature-flags/feature-flags.service';
import {
  MANAGER_ROLES,
  WorkLeaveException,
  assertHrAdmitted,
} from '../staff/dto/work-and-leave.dto';
import {
  PrincipalApprovalScope,
  requirePrincipalApprovalScope,
} from './principal-approval-scope.helper';

/** Aggregated pending-approval counts surfaced on the principal dashboard. */
export interface PendingApprovalsCounts {
  assessments: number;
  expenses: number;
  leaveRequests: number;
}

/**
 * Read-side service for the principal "pending approvals" widgets. Tenant id is
 * always resolved from the JWT (passed in by the controller) — never from
 * request params/body. Applied-schema-only tables are queried with bounded,
 * parameterized SQL when the desired Prisma schema has no generated model.
 */
@Injectable()
export class PrincipalApprovalsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly flags: FeatureFlagsService,
  ) {}

  /** Resolves the caller's tenant: prefer the JWT claim, else profiles lookup. */
  async resolveTenantId(tenantId?: string, userId?: string): Promise<string> {
    if (tenantId) return tenantId;
    if (!userId) return '';
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return profile?.tenant_id ?? '';
  }

  /** Count assessments awaiting principal sign-off (pending/submitted/draft). */
  async assessmentsCount(
    tenantId: string,
    organizationIds?: readonly string[] | null,
  ): Promise<{ count: number }> {
    if (!tenantId) return { count: 0 };
    const count = await this.prisma.assessments.count({
      where: {
        tenant_id: tenantId,
        ...(organizationIds
          ? {
              classes: {
                is: { organization_id: { in: [...organizationIds] } },
              },
            }
          : {}),
        is_published: false,
        status: { in: ['pending', 'submitted'] },
      },
    });
    return { count };
  }

  /**
   * Count the real applied expense_approvals table. Prisma's desired schema
   * omits this model, so use a parameterized tenant-scoped aggregate.
   */
  async expensesCount(tenantId: string): Promise<{ count: number }> {
    if (!tenantId) return { count: 0 };
    const [row] = await this.prisma.$queryRaw<Array<{ count: number }>>(
      Prisma.sql`
        SELECT COUNT(*)::int AS count
        FROM public.expense_approvals
        WHERE tenant_id = ${tenantId}::uuid
          AND status = 'pending'
      `,
    );
    return { count: row?.count ?? 0 };
  }

  /**
   * Count pending staff leave requests with the same predicate as the list the
   * count badges: only the leaf schools the caller manages (never a wildcard).
   */
  async leaveRequestsCount(
    tenantId: string,
    organizationIds: readonly string[] | null | undefined,
    leaves: readonly string[],
  ): Promise<{ count: number }> {
    if (!tenantId || leaves.length === 0) return { count: 0 };
    const count = await this.prisma.staff_leave_requests.count({
      where: {
        tenant_id: tenantId,
        organization_id: { in: [...leaves] },
        status: 'pending',
        ...(organizationIds
          ? {
              staff: {
                is: { organization_id: { in: [...organizationIds] } },
              },
            }
          : {}),
      },
    });
    return { count };
  }

  /** Combined counts used by the dashboard's single-call path. */
  async counts(
    tenantId: string,
    organizationIds: readonly string[] | null | undefined,
    leaves: readonly string[],
  ): Promise<PendingApprovalsCounts> {
    if (!tenantId) return { assessments: 0, expenses: 0, leaveRequests: 0 };
    const [assessments, expenses, leaveRequests] = await Promise.all([
      this.assessmentsCount(tenantId, organizationIds),
      organizationIds
        ? Promise.resolve({ count: 0 })
        : this.expensesCount(tenantId),
      this.leaveRequestsCount(tenantId, organizationIds, leaves),
    ]);
    return {
      assessments: assessments.count,
      expenses: expenses.count,
      leaveRequests: leaveRequests.count,
    };
  }

  private async callerScope(userId: string): Promise<PrincipalApprovalScope> {
    return requirePrincipalApprovalScope(this.prisma, userId);
  }

  async countsForUser(userId: string): Promise<PendingApprovalsCounts> {
    const scope = await this.callerScope(userId);
    return this.counts(
      scope.tenantId,
      scope.tenantWide ? null : scope.organizationIds,
      await this.visibleLeaves(scope.tenantId, userId),
    );
  }

  async assessmentsCountForUser(userId: string): Promise<{ count: number }> {
    const scope = await this.callerScope(userId);
    return this.assessmentsCount(
      scope.tenantId,
      scope.tenantWide ? null : scope.organizationIds,
    );
  }

  /**
   * Like the leave list, the count is absent (404) unless the HR flag is on and
   * 503 if the flag cannot be read.
   */
  async leaveRequestsCountForUser(userId: string): Promise<{ count: number }> {
    const scope = await requirePrincipalApprovalScope(
      this.prisma,
      userId,
      (tenantId) => assertHrAdmitted(this.flags, tenantId),
    );
    return this.leaveRequestsCount(
      scope.tenantId,
      scope.tenantWide ? null : scope.organizationIds,
      await this.managedLeafIds(scope.tenantId, userId),
    );
  }

  private async managedLeafIds(tenantId: string, userId: string) {
    return [
      ...(await managedLeaves(this.prisma, tenantId, userId, MANAGER_ROLES)),
    ];
  }

  /**
   * The leaves the combined dashboard count may include: none while the HR flag
   * is off (the badge shows zero, not an error that would hide the other
   * counts); an unreadable flag still fails as 503.
   */
  private async visibleLeaves(tenantId: string, userId: string) {
    try {
      await assertHrAdmitted(this.flags, tenantId);
    } catch (e) {
      if (e instanceof WorkLeaveException && e.getStatus() === 404) return [];
      throw e;
    }
    return this.managedLeafIds(tenantId, userId);
  }
}
