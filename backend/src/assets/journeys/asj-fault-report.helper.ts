import type { maintenance_faults } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';

type ScopeWhere = { tenant_id: string; organization_id: string };

/**
 * The POST /maintenance/faults body (FR-005): the stored maintenance_faults
 * row and the out-of-service control that covers it. The first write and an
 * intent replay both answer through this mapper (feature 58: the route is
 * "idempotent"; UX_SPEC: "duplicate replay returns the original result").
 */
export function faultReportBody(
  fault: maintenance_faults,
  outOfServiceId: string,
) {
  return { fault, outOfServiceId };
}

/**
 * Rebuild a replayed fault report from the stored rows: the control the fault
 * opened (`fault_id`), otherwise the asset's control that was active when the
 * fault was recorded (created at or before it, not released before it), which
 * is the one `planOutOfService` kept. Nothing is written.
 */
export async function readFaultReport(
  prisma: PrismaService,
  where: ScopeWhere,
  fault: maintenance_faults,
) {
  const opened = await prisma.maintenance_out_of_service.findFirst({
    where: { ...where, fault_id: fault.id },
    select: { id: true },
  });
  const control =
    opened ??
    (await prisma.maintenance_out_of_service.findFirst({
      where: {
        ...where,
        asset_id: fault.asset_id,
        created_at: { lte: fault.created_at },
        OR: [{ released_at: null }, { released_at: { gt: fault.created_at } }],
      },
      orderBy: { created_at: 'desc' },
      select: { id: true },
    }));
  if (!control) {
    throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Not found');
  }
  return faultReportBody(fault, control.id);
}
