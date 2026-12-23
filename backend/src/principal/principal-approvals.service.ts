import {
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  Optional,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  PrincipalApprovalScope,
  requirePrincipalApprovalScope,
} from './principal-approval-scope.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  DENY_ALL_WORK_LEAVE_GRANTS,
  WORK_LEAVE_GRANTS,
  type WorkLeaveGrantPort,
} from '../common/capabilities/work-and-leave.capabilities';
import {
  pendingGovernedLeaveWhere,
  requirePrincipalLeaveScope,
  resolvePrincipalLeaveAuthority,
} from './principal-leave-projection.helper';
import type { PrincipalApprovalCountsDto } from './dto/principal-approval-counts.dto';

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
    @Optional()
    @Inject(WORK_LEAVE_GRANTS)
    private readonly leaveGrants: WorkLeaveGrantPort = DENY_ALL_WORK_LEAVE_GRANTS,
  ) {}

  /** Resolves the caller's tenant: prefer the JWT claim, else profiles lookup. */
  async resolveTenantId(tenantId?: string, userId?: string): Promise<string> {
    if (tenantId) return tenantId;
    requireActorId(userId);
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return requireTenantId(profile?.tenant_id);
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

  /** Count pending staff leave requests for the tenant. */
  async leaveRequestsCount(
    tenantId: string,
    organizationIds?: readonly string[] | null,
  ): Promise<{ count: number }> {
    if (!tenantId) return { count: 0 };
    const count = await this.prisma.leave_requests.count({
      where: pendingGovernedLeaveWhere(tenantId, organizationIds),
    });
    return { count };
  }

  /**
   * Combined counts used by the dashboard's single-call path. DLP-3a: a figure
   * that is not counted is null. `'unavailable'` means no leave authority.
   */
  async counts(
    tenantId: string,
    organizationIds?: readonly string[] | null,
    leaveOrganizationIds:
      readonly string[] | null | undefined | 'unavailable' = organizationIds,
  ): Promise<PrincipalApprovalCountsDto> {
    if (!tenantId) return { assessments: 0, expenses: 0, leaveRequests: 0 };
    const [assessments, expenses, leaveRequests] = await Promise.all([
      this.assessmentsCount(tenantId, organizationIds),
      organizationIds ? null : this.expensesCount(tenantId),
      leaveOrganizationIds === 'unavailable'
        ? null
        : this.leaveRequestsCount(tenantId, leaveOrganizationIds),
    ]);
    return {
      assessments: assessments.count,
      expenses: expenses?.count ?? null,
      leaveRequests: leaveRequests?.count ?? null,
    };
  }

  private async callerScope(userId: string): Promise<PrincipalApprovalScope> {
    return requirePrincipalApprovalScope(this.prisma, userId);
  }

  async countsForUser(userId: string): Promise<PrincipalApprovalCountsDto> {
    const scope = await this.callerScope(userId);
    const leave = await resolvePrincipalLeaveAuthority(
      this.prisma,
      this.leaveGrants,
      userId,
    );
    if (scope.tenantId !== leave.tenantId) {
      Logger.warn(
        'Leave dashboard read denied: tenant changed',
        'PrincipalLeaveProjection',
      );
      throw new ForbiddenException({
        code: 'WORK_LEAVE.CAPABILITY.NOT_GRANTED',
        message: 'Leave scope changed; refresh before reading the dashboard.',
      });
    }
    return this.counts(
      scope.tenantId,
      scope.tenantWide ? null : scope.organizationIds,
      !leave.scope
        ? 'unavailable'
        : leave.scope.tenantWide
          ? null
          : leave.scope.organizationIds,
    );
  }

  async assessmentsCountForUser(userId: string): Promise<{ count: number }> {
    const scope = await this.callerScope(userId);
    return this.assessmentsCount(
      scope.tenantId,
      scope.tenantWide ? null : scope.organizationIds,
    );
  }

  /** DLP-3b: expense rows carry no school key, so only a tenant-wide count exists. */
  async expensesCountForUser(userId: string): Promise<{ count: number }> {
    const scope = await this.callerScope(userId);
    if (!scope.tenantWide) {
      throw new DomainException(
        ErrorCode.AUTH_CAPABILITY_DENIED,
        'A tenant-wide approval scope is required to count expense claims.',
      );
    }
    return this.expensesCount(scope.tenantId);
  }

  async leaveRequestsCountForUser(userId: string): Promise<{ count: number }> {
    const scope = await requirePrincipalLeaveScope(
      this.prisma,
      this.leaveGrants,
      userId,
    );
    return this.leaveRequestsCount(
      scope.tenantId,
      scope.tenantWide ? null : scope.organizationIds,
    );
  }
}
