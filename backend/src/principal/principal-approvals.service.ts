import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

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
  async assessmentsCount(tenantId: string): Promise<{ count: number }> {
    if (!tenantId) return { count: 0 };
    const count = await this.prisma.assessments.count({
      where: {
        tenant_id: tenantId,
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
  async leaveRequestsCount(tenantId: string): Promise<{ count: number }> {
    if (!tenantId) return { count: 0 };
    const count = await this.prisma.staff_leave_requests.count({
      where: { tenant_id: tenantId, status: 'pending' },
    });
    return { count };
  }

  /** Combined counts used by the dashboard's single-call path. */
  async counts(tenantId: string): Promise<PendingApprovalsCounts> {
    if (!tenantId) return { assessments: 0, expenses: 0, leaveRequests: 0 };
    const [assessments, leaveRequests] = await Promise.all([
      this.assessmentsCount(tenantId),
      this.leaveRequestsCount(tenantId),
    ]);
    return {
      assessments: assessments.count,
      expenses: this.expensesCount(tenantId).count,
      leaveRequests: leaveRequests.count,
    };
  }
}
