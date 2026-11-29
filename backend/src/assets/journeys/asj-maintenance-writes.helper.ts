import type { maintenance_work_orders } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  scopeWhere,
  writeJourneyAudit,
  type JourneyScope,
} from './asj-context.helper';
import {
  planOutOfService,
  versionsAfterAcceptance,
} from './asj-maintenance.helper';
import { faultReportBody } from './asj-fault-report.helper';
import type {
  AssetJourneyAcceptanceDto,
  AssetJourneyFaultDto,
} from './dto/asj-maintenance.dto';

type MaintenanceScopeWhere = ReturnType<typeof scopeWhere>;

/** FR-005 fault write: fault row, single ACTIVE out-of-service control, audit. */
export function writeFaultReport(
  prisma: PrismaService,
  scope: JourneyScope,
  where: MaintenanceScopeWhere,
  actorId: string,
  dto: AssetJourneyFaultDto,
  digest: string,
) {
  return prisma.$transaction(async (tx) => {
    const fault = await tx.maintenance_faults.create({
      data: {
        ...where,
        asset_id: dto.assetId,
        risk: dto.risk,
        description: dto.description,
        reported_by: actorId,
        intent_id: dto.intent_id,
        request_digest: digest,
      },
    });
    const active = await tx.maintenance_out_of_service.findFirst({
      where: { ...where, asset_id: dto.assetId, state: 'ACTIVE' },
      select: { id: true },
    });
    const plan = planOutOfService(active);
    const controlId =
      plan.kind === 'KEEP_EXISTING'
        ? plan.controlId
        : (
            await tx.maintenance_out_of_service.create({
              data: {
                ...where,
                asset_id: dto.assetId,
                fault_id: fault.id,
                state: 'ACTIVE',
              },
            })
          ).id;
    await writeJourneyAudit(
      tx,
      scope,
      'maintenance.fault.recorded',
      'maintenance_fault',
      fault.id,
      {
        out_of_service_id: controlId,
      },
    );
    return faultReportBody(fault, controlId);
  });
}

/** FR-006 acceptance write: custody CAS, acceptance, release of the control. */
export function writeAcceptance(
  prisma: PrismaService,
  scope: JourneyScope,
  where: MaintenanceScopeWhere,
  actorId: string,
  dto: AssetJourneyAcceptanceDto,
  order: maintenance_work_orders,
  next: ReturnType<typeof versionsAfterAcceptance>,
  digest: string,
) {
  return prisma.$transaction(async (tx) => {
    const cas = await tx.assets.updateMany({
      where: {
        ...where,
        id: order.asset_id,
        custody_version: dto.baseCustodyVersion,
      },
      data: {
        custody_version: next.custodyVersion,
        condition_version: next.conditionVersion,
        condition: dto.condition,
        updated_at: new Date(),
      },
    });
    if (cas.count !== 1)
      throw new DomainException(
        ErrorCode.ASSET_STALE_CUSTODY,
        'Custody changed.',
      );
    const acceptance = await tx.maintenance_acceptances.create({
      data: {
        ...where,
        work_order_id: order.id,
        asset_id: order.asset_id,
        inspector_id: actorId,
        safety_inspection_ref: dto.safetyInspectionRef,
        condition: dto.condition,
        condition_version: next.conditionVersion,
        custody_version: next.custodyVersion,
        intent_id: dto.intent_id,
        request_digest: digest,
      },
    });
    await tx.maintenance_work_orders.updateMany({
      where: { ...where, id: order.id, state: 'ISSUED' },
      data: { state: 'ACCEPTED', version: { increment: 1 } },
    });
    // Faults are retained; only the out-of-service control is released.
    await tx.maintenance_out_of_service.updateMany({
      where: { ...where, asset_id: order.asset_id, state: 'ACTIVE' },
      data: {
        state: 'RELEASED',
        released_by_acceptance_id: acceptance.id,
        released_at: new Date(),
      },
    });
    await writeJourneyAudit(
      tx,
      scope,
      'maintenance.acceptance.recorded',
      'maintenance_acceptance',
      acceptance.id,
      {
        custody_version: next.custodyVersion,
        condition_version: next.conditionVersion,
      },
    );
    return acceptance;
  });
}
