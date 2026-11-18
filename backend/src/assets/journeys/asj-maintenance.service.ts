import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  assertIntentReplay,
  intentDigest,
  resolveJourneyScope,
  scopeWhere,
  writeJourneyAudit,
} from './asj-context.helper';
import {
  assertAcceptance,
  assertWorkOrderCapture,
  planOutOfService,
  versionsAfterAcceptance,
} from './asj-maintenance.helper';
import type {
  AssetJourneyAcceptanceDto,
  AssetJourneyFaultDto,
  AssetJourneyWorkOrderDto,
} from './dto/asj-maintenance.dto';

const notFound = () => new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Not found');

/** FR-005/FR-006 / US-58.3: fault triage, work order and independent acceptance. */
@Injectable()
export class AssetJourneyMaintenanceService {
  constructor(private readonly prisma: PrismaService) {}

  async reportFault(actorId: string, dto: AssetJourneyFaultDto) {
    const scope = await resolveJourneyScope(this.prisma, actorId, 'maintenance.fault.report', dto.organizationId);
    const where = scopeWhere(scope);
    const digest = intentDigest({ ...dto });
    const replay = await this.prisma.maintenance_faults.findFirst({ where: { ...where, intent_id: dto.intent_id } });
    if (assertIntentReplay(replay, digest)) return replay;
    const asset = await this.prisma.assets.findFirst({ where: { ...where, id: dto.assetId }, select: { id: true } });
    if (!asset) throw notFound();
    return this.prisma.$transaction(async (tx) => {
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
                data: { ...where, asset_id: dto.assetId, fault_id: fault.id, state: 'ACTIVE' },
              })
            ).id;
      await writeJourneyAudit(tx, scope, 'maintenance.fault.recorded', 'maintenance_fault', fault.id, {
        out_of_service_id: controlId,
      });
      return { fault, outOfServiceId: controlId };
    });
  }

  async issueWorkOrder(actorId: string, dto: AssetJourneyWorkOrderDto) {
    const scope = await resolveJourneyScope(this.prisma, actorId, 'maintenance.workorder.issue', dto.organizationId);
    const where = scopeWhere(scope);
    const digest = intentDigest({ ...dto });
    const replay = await this.prisma.maintenance_work_orders.findFirst({ where: { ...where, intent_id: dto.intent_id } });
    if (assertIntentReplay(replay, digest)) return replay;
    const fault = await this.prisma.maintenance_faults.findFirst({ where: { ...where, id: dto.faultId } });
    if (!fault) throw notFound();
    const amount = assertWorkOrderCapture({
      parts: dto.parts,
      costAmount: dto.costAmount,
      costCurrency: dto.costCurrency,
      evidenceRef: dto.evidenceRef,
    });
    return this.prisma.$transaction(async (tx) => {
      const row = await tx.maintenance_work_orders.create({
        data: {
          ...where,
          asset_id: fault.asset_id,
          fault_id: fault.id,
          issued_by: actorId,
          performer_id: dto.performerId,
          parts: dto.parts as unknown as Prisma.InputJsonValue,
          cost_amount: amount,
          cost_currency: dto.costCurrency,
          evidence_ref: dto.evidenceRef,
          resolution: dto.resolution ?? null,
          state: 'ISSUED',
          intent_id: dto.intent_id,
          request_digest: digest,
        },
      });
      await writeJourneyAudit(tx, scope, 'maintenance.workorder.issued', 'maintenance_work_order', row.id);
      return row;
    });
  }

  async accept(actorId: string, workOrderId: string, dto: AssetJourneyAcceptanceDto) {
    const scope = await resolveJourneyScope(this.prisma, actorId, 'maintenance.inspection.accept', dto.organizationId);
    const where = scopeWhere(scope);
    const digest = intentDigest({ workOrderId, ...dto });
    const replay = await this.prisma.maintenance_acceptances.findFirst({ where: { ...where, intent_id: dto.intent_id } });
    if (assertIntentReplay(replay, digest)) return replay;
    const order = await this.prisma.maintenance_work_orders.findFirst({ where: { ...where, id: workOrderId } });
    if (!order) throw notFound();
    assertAcceptance({
      inspectorId: actorId,
      performerId: order.performer_id,
      inspectionOutcome: dto.inspectionOutcome,
      safetyInspectionRef: dto.safetyInspectionRef,
      workOrderState: order.state,
    });
    const asset = await this.prisma.assets.findFirst({
      where: { ...where, id: order.asset_id },
      select: { custody_version: true, condition_version: true },
    });
    if (!asset) throw notFound();
    if (asset.custody_version !== dto.baseCustodyVersion) {
      throw new DomainException(ErrorCode.ASSET_STALE_CUSTODY, 'Custody changed.');
    }
    const next = versionsAfterAcceptance(asset);
    return this.prisma.$transaction(async (tx) => {
      const cas = await tx.assets.updateMany({
        where: { ...where, id: order.asset_id, custody_version: dto.baseCustodyVersion },
        data: {
          custody_version: next.custodyVersion,
          condition_version: next.conditionVersion,
          condition: dto.condition,
          updated_at: new Date(),
        },
      });
      if (cas.count !== 1) throw new DomainException(ErrorCode.ASSET_STALE_CUSTODY, 'Custody changed.');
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
        data: { state: 'RELEASED', released_by_acceptance_id: acceptance.id, released_at: new Date() },
      });
      await writeJourneyAudit(tx, scope, 'maintenance.acceptance.recorded', 'maintenance_acceptance', acceptance.id, {
        custody_version: next.custodyVersion,
        condition_version: next.conditionVersion,
      });
      return acceptance;
    });
  }
}
