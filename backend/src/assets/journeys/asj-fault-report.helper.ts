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
 * The in-transaction fault audit records the exact control opened or kept.
 * Never infer that identity from transaction timestamps: a neighbouring
 * control can overlap that window. Missing evidence fails closed.
 */
export async function readFaultReport(
  prisma: PrismaService,
  where: ScopeWhere,
  fault: maintenance_faults,
) {
  const audit = await prisma.audit_logs.findFirst({
    where: {
      tenant_id: where.tenant_id,
      resource_type: 'maintenance_fault',
      resource_id: fault.id,
      action: 'maintenance.fault.recorded',
      status: 'success',
      changes: { path: ['organization_id'], equals: where.organization_id },
    },
    select: { changes: true },
  });
  const changes = audit?.changes;
  const controlId =
    changes && typeof changes === 'object' && !Array.isArray(changes)
      ? changes.out_of_service_id
      : null;
  const control =
    typeof controlId === 'string'
      ? await prisma.maintenance_out_of_service.findFirst({
          where: {
            ...where,
            id: controlId,
            asset_id: fault.asset_id,
          },
          select: { id: true },
        })
      : null;
  if (!control) {
    throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Not found');
  }
  return faultReportBody(fault, control.id);
}
