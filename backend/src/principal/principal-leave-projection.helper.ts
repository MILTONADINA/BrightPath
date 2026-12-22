import { ForbiddenException, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { resolveProfileTenantId } from '../grades/grades-current-student.helper';
import {
  WORK_LEAVE_CAPABILITIES,
  type WorkLeaveGrantPort,
} from '../common/capabilities/work-and-leave.capabilities';
import type { PrincipalApprovalScope } from './principal-approval-scope.helper';

/** J097 / A2: leave read authority comes from the governed grant, not a title. */
export async function requirePrincipalLeaveScope(
  prisma: PrismaService,
  grants: WorkLeaveGrantPort,
  userId: string,
): Promise<PrincipalApprovalScope> {
  const tenantId = userId ? await resolveProfileTenantId(prisma, userId) : null;
  const scope = tenantId
    ? await grants.scopeFor(
        tenantId,
        userId,
        WORK_LEAVE_CAPABILITIES.LEAVE_READ,
      )
    : null;
  if (
    !tenantId ||
    !scope ||
    (!scope.tenantWide && !scope.organizationIds.length)
  ) {
    Logger.warn(
      'Leave dashboard read denied: capability unavailable',
      'PrincipalLeaveProjection',
    );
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

/** Category/dates/identity only; reasons and evidence never enter this query. */
export async function pendingGovernedLeave(
  prisma: PrismaService,
  scope: PrincipalApprovalScope,
) {
  const organizationIds = scope.tenantWide ? null : scope.organizationIds;
  const rows = await prisma.leave_requests.findMany({
    where: pendingGovernedLeaveWhere(scope.tenantId, organizationIds),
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
    take: 100,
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
