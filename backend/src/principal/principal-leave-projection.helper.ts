import { ForbiddenException, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { resolveProfileTenantId } from '../grades/grades-current-student.helper';
import {
  WORK_LEAVE_CAPABILITIES,
  type WorkLeaveGrantPort,
} from '../common/capabilities/work-and-leave.capabilities';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import type { PrincipalApprovalScope } from './principal-approval-scope.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * J097 / A2: leave read authority comes from the governed grant, not a title.
 * `scope` is null when the caller has none (DLP-3). The tenant it was resolved
 * for is still returned, so DLP-4 can compare it. Grant-source failures throw.
 */
export async function resolvePrincipalLeaveAuthority(
  prisma: PrismaService,
  grants: WorkLeaveGrantPort,
  userId: string,
): Promise<{ tenantId: string | null; scope: ActorOrganizationScope | null }> {
  const tenantId = userId ? await resolveProfileTenantId(prisma, userId) : null;
  const scope = tenantId
    ? await grants.scopeFor(
        tenantId,
        userId,
        WORK_LEAVE_CAPABILITIES.LEAVE_READ,
      )
    : null;
  if (!scope || (!scope.tenantWide && !scope.organizationIds.length)) {
    Logger.warn(
      'Leave dashboard read denied: capability unavailable',
      'PrincipalLeaveProjection',
    );
    return { tenantId, scope: null };
  }
  return { tenantId, scope };
}

/** The leave-only reads: missing authority refuses the whole request. */
export async function requirePrincipalLeaveScope(
  prisma: PrismaService,
  grants: WorkLeaveGrantPort,
  userId: string,
): Promise<PrincipalApprovalScope> {
  const { tenantId, scope } = await resolvePrincipalLeaveAuthority(
    prisma,
    grants,
    userId,
  );
  if (!tenantId || !scope) {
    throw new ForbiddenException({
      code: 'WORK_LEAVE.CAPABILITY.NOT_GRANTED',
      message:
        'Principal approval scope is unavailable for leave; ask the institution to name an authorized reader.',
    });
  }
  return { tenantId, ...scope };
}

/** Native governed records only. Never infer a policy or import legacy rows. */
export function pendingGovernedLeaveWhere(
  tenantId: string,
  organizationIds?: readonly string[] | null,
): Prisma.leave_requestsWhereInput {
  return {
    tenant_id: tenantId,
    provenance: 'NATIVE',
    policy_version_id: { not: null },
    state: { in: ['REQUESTED', 'APPEALED'] },
    ...(organizationIds
      ? { organization_id: { in: [...organizationIds] } }
      : {}),
  };
}

export interface LeaveQueuePage {
  cursor?: string;
  limit: number;
}

/**
 * DLP-7: the pending predicate, continued after `cursor`. The cursor record
 * must be one of the reader's own; it stays a valid position once decided, so
 * it is admitted to the ordered set and then skipped.
 */
async function leaveQueueSeek(
  prisma: PrismaService,
  tenantId: string,
  organizationIds: readonly string[] | null,
  cursor: string | undefined,
): Promise<
  Pick<Prisma.leave_requestsFindManyArgs, 'where' | 'cursor' | 'skip'>
> {
  const pending = pendingGovernedLeaveWhere(tenantId, organizationIds);
  if (!cursor) return { where: pending };
  const { state, ...own } = pending;
  const anchor = await prisma.leave_requests.findFirst({
    where: { ...own, id: cursor },
    select: { id: true },
  });
  if (!anchor) {
    throw new DomainException(
      ErrorCode.PAGE_CURSOR_INVALID,
      'This page cursor is not valid for this queue. Reload the queue.',
    );
  }
  return {
    where: { ...own, OR: [{ state }, { id: cursor }] },
    cursor: { id: cursor },
    skip: 1,
  };
}

/** Category/dates/identity only; reasons and evidence never enter this query. */
export async function pendingGovernedLeave(
  prisma: PrismaService,
  scope: PrincipalApprovalScope,
  page: LeaveQueuePage = { limit: 100 },
) {
  const organizationIds = scope.tenantWide ? null : scope.organizationIds;
  const rows = await prisma.leave_requests.findMany({
    ...(await leaveQueueSeek(
      prisma,
      scope.tenantId,
      organizationIds,
      page.cursor,
    )),
    select: {
      id: true,
      staff_id: true,
      organization_id: true,
      category: true,
      start_date: true,
      end_date: true,
      created_at: true,
    },
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    take: page.limit ?? 100,
  });
  if (!rows.length) return [];
  const staff = await prisma.staff.findMany({
    where: {
      tenant_id: scope.tenantId,
      id: { in: rows.map((row) => row.staff_id) },
      organization_id: { in: rows.map((row) => row.organization_id) },
      deleted_at: null,
    },
    select: {
      id: true,
      organization_id: true,
      profiles: { select: { full_name: true } },
    },
    take: 100,
  });
  return rows.map((row) => {
    const person = staff.find(
      (candidate) =>
        candidate.id === row.staff_id &&
        candidate.organization_id === row.organization_id,
    );
    return {
      id: row.id,
      start_date: row.start_date,
      end_date: row.end_date,
      leave_type: row.category,
      // Compatibility fields: deliberately redacted, not a missing reason.
      reason: '',
      status: 'pending',
      created_at: row.created_at,
      staff: person
        ? {
            profiles: person.profiles
              ? { full_name: person.profiles.full_name ?? '' }
              : null,
          }
        : null,
    };
  });
}
