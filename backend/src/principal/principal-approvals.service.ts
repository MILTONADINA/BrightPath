import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  PrincipalApprovalScope,
  resolvePrincipalApprovalScope,
  schoolScopeMissing,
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
 * request params/body. Where a backing table does not exist (expenses), a
 * well-formed zero is returned rather than inventing a table.
 */
@Injectable()
export class PrincipalApprovalsService {
  constructor(private readonly prisma: PrismaService) {}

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
    organizationId?: string | null,
  ): Promise<{ count: number }> {
    if (!tenantId) return { count: 0 };
    const count = await this.prisma.assessments.count({
      where: {
        tenant_id: tenantId,
        ...(organizationId
          ? { classes: { is: { organization_id: organizationId } } }
          : {}),
        is_published: false,
        status: { in: ['pending', 'submitted'] },
      },
    });
    return { count };
  }

  /**
   * Count pending expense claims. There is no expense/expense_claims table in
   * the schema, so this returns a well-formed zero by contract.
   */
  expensesCount(tenantId: string): { count: number } {
    if (!tenantId) return { count: 0 };
    return { count: 0 };
  }

  /** Count pending staff leave requests for the tenant. */
  async leaveRequestsCount(
    tenantId: string,
    organizationId?: string | null,
  ): Promise<{ count: number }> {
    if (!tenantId) return { count: 0 };
    const count = await this.prisma.staff_leave_requests.count({
      where: {
        tenant_id: tenantId,
        status: 'pending',
        ...(organizationId
          ? { staff: { is: { organization_id: organizationId } } }
          : {}),
      },
    });
    return { count };
  }

  /** Combined counts used by the dashboard's single-call path. */
  async counts(
    tenantId: string,
    organizationId?: string | null,
  ): Promise<PendingApprovalsCounts> {
    if (!tenantId) return { assessments: 0, expenses: 0, leaveRequests: 0 };
    const [assessments, leaveRequests] = await Promise.all([
      this.assessmentsCount(tenantId, organizationId),
      this.leaveRequestsCount(tenantId, organizationId),
    ]);
    return {
      assessments: assessments.count,
      expenses: this.expensesCount(tenantId).count,
      leaveRequests: leaveRequests.count,
    };
  }

  private async callerScope(
    userId: string,
  ): Promise<PrincipalApprovalScope | null> {
    const scope = await resolvePrincipalApprovalScope(this.prisma, userId);
    return !scope || schoolScopeMissing(scope) ? null : scope;
  }

  async countsForUser(userId: string): Promise<PendingApprovalsCounts> {
    const scope = await this.callerScope(userId);
    return scope
      ? this.counts(
          scope.tenantId,
          scope.tenantWide ? null : scope.organizationId,
        )
      : { assessments: 0, expenses: 0, leaveRequests: 0 };
  }

  async assessmentsCountForUser(userId: string): Promise<{ count: number }> {
    const scope = await this.callerScope(userId);
    return scope
      ? this.assessmentsCount(
          scope.tenantId,
          scope.tenantWide ? null : scope.organizationId,
        )
      : { count: 0 };
  }

  async leaveRequestsCountForUser(userId: string): Promise<{ count: number }> {
    const scope = await this.callerScope(userId);
    return scope
      ? this.leaveRequestsCount(
          scope.tenantId,
          scope.tenantWide ? null : scope.organizationId,
        )
      : { count: 0 };
  }
}
