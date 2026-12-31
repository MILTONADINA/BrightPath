import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  assertActorIntentReplay,
  assertIntentReplay,
  intentDigest,
  requireLeafPerson,
  resolveJourneyScope,
  scopeWhere,
  writeJourneyAudit,
} from './asj-context.helper';
import {
  assertAcceptance,
  assertWorkOrderCapture,
  versionsAfterAcceptance,
} from './asj-maintenance.helper';
import {
  writeAcceptance,
  writeFaultReport,
} from './asj-maintenance-writes.helper';
import { readFaultReport } from './asj-fault-report.helper';
import { requireActivatedClass } from './asj-class-activation.service';
import type {
  AssetJourneyAcceptanceDto,
  AssetJourneyFaultDto,
  AssetJourneyWorkOrderDto,
} from './dto/asj-maintenance.dto';

const notFound = () =>
  new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Not found');

/** FR-005/FR-006 / US-58.3: fault triage, work order and independent acceptance. */
@Injectable()
export class AssetJourneyMaintenanceService {
  constructor(private readonly prisma: PrismaService) {}

  async reportFault(actorId: string, dto: AssetJourneyFaultDto) {
    const scope = await resolveJourneyScope(
      this.prisma,
      actorId,
      'maintenance.fault.report',
      dto.organizationId,
    );
    const where = scopeWhere(scope);
    const digest = intentDigest({ ...dto });
    const replay = await this.prisma.maintenance_faults.findFirst({
      where: { ...where, intent_id: dto.intent_id },
    });
    if (
      replay &&
      assertActorIntentReplay(replay, digest, replay.reported_by, actorId)
    ) {
      return readFaultReport(this.prisma, where, replay);
    }
    const asset = await this.prisma.assets.findFirst({
      where: { ...where, id: dto.assetId },
      select: { id: true },
    });
    if (!asset) throw notFound();
    return writeFaultReport(this.prisma, scope, where, actorId, dto, digest);
  }

  async issueWorkOrder(actorId: string, dto: AssetJourneyWorkOrderDto) {
    const scope = await resolveJourneyScope(
      this.prisma,
      actorId,
      'maintenance.workorder.issue',
      dto.organizationId,
    );
    const where = scopeWhere(scope);
    const digest = intentDigest({ ...dto });
    const replay = await this.prisma.maintenance_work_orders.findFirst({
      where: { ...where, intent_id: dto.intent_id },
    });
    if (assertIntentReplay(replay, digest)) return replay;
    const fault = await this.prisma.maintenance_faults.findFirst({
      where: { ...where, id: dto.faultId },
    });
    if (!fault) throw notFound();
    const asset = await this.prisma.assets.findFirst({
      where: { ...where, id: fault.asset_id },
      select: { asset_category_id: true },
    });
    if (!asset) throw notFound();
    await requireLeafPerson(this.prisma, scope, dto.performerId);
    // FR-011: lead times come from the class inputs; without them it is blocked.
    await requireActivatedClass(
      this.prisma,
      where,
      asset.asset_category_id,
      'maintenance',
    );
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
      await writeJourneyAudit(
        tx,
        scope,
        'maintenance.workorder.issued',
        'maintenance_work_order',
        row.id,
      );
      return row;
    });
  }

  async accept(
    actorId: string,
    workOrderId: string,
    dto: AssetJourneyAcceptanceDto,
  ) {
    const scope = await resolveJourneyScope(
      this.prisma,
      actorId,
      'maintenance.inspection.accept',
      dto.organizationId,
    );
    const where = scopeWhere(scope);
    const digest = intentDigest({ workOrderId, ...dto });
    const replay = await this.prisma.maintenance_acceptances.findFirst({
      where: { ...where, intent_id: dto.intent_id },
    });
    if (assertIntentReplay(replay, digest)) return replay;
    const order = await this.prisma.maintenance_work_orders.findFirst({
      where: { ...where, id: workOrderId },
    });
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
      throw new DomainException(
        ErrorCode.ASSET_STALE_CUSTODY,
        'Custody changed.',
      );
    }
    const next = versionsAfterAcceptance(asset);
    return writeAcceptance(
      this.prisma,
      scope,
      where,
      actorId,
      dto,
      order,
      next,
      digest,
    );
  }
}
