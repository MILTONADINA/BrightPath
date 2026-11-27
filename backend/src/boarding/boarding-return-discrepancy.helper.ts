import { NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  boardingRecordOrganizationWhere,
  TENANT_WIDE_BOARDING_SCOPE,
} from './boarding-organization-scope.helper';

/** Page size cap for reconciliation lists (API conventions: at most 100). */
export const RETURN_DISCREPANCY_MAX_PAGE = 100;

/**
 * Open return discrepancies for authorized welfare actors (BP-BOARDING-RETURN-001).
 * Returns only identifiers, kind and timestamps: no welfare, health or conduct
 * content and no recipient contact (FR-013).
 */
export async function listOpenReturnDiscrepancies(
  prisma: PrismaService,
  tenantId: string,
  limit: number,
  scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
) {
  const take = Math.min(Math.max(limit, 1), RETURN_DISCREPANCY_MAX_PAGE);
  return prisma.boarding_return_discrepancies.findMany({
    where: {
      tenant_id: tenantId,
      status: 'open',
      ...boardingRecordOrganizationWhere(scope),
    },
    select: {
      id: true,
      exeat_id: true,
      kind: true,
      observed_at: true,
      created_at: true,
      status: true,
    },
    orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
    take,
  });
}

/** Human resolution of one discrepancy with a note; the leave itself is not changed. */
export async function resolveReturnDiscrepancy(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  actorId: string,
  note: string,
  scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
) {
  const scopeWhere = boardingRecordOrganizationWhere(scope);
  const row = await prisma.boarding_return_discrepancies.findFirst({
    where: { id, tenant_id: tenantId, ...scopeWhere },
    select: { id: true, status: true },
  });
  if (!row) throw new NotFoundException('Return discrepancy not found');
  const transitioned = await prisma.boarding_return_discrepancies.updateMany({
    where: { id, tenant_id: tenantId, status: 'open', ...scopeWhere },
    data: {
      status: 'resolved',
      resolution_note: note,
      resolved_by: actorId,
      resolved_at: new Date(),
    },
  });
  if (transitioned.count === 0) {
    throw new ConflictException({
      code: 'ALREADY_RESOLVED',
      message: 'Return discrepancy is already resolved',
    });
  }
  return prisma.boarding_return_discrepancies.findFirst({
    where: { id, tenant_id: tenantId, ...scopeWhere },
  });
}
