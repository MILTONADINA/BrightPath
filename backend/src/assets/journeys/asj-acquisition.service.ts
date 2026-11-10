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
  assertCommitmentApproval,
  assertUnitMatches,
  planReceiptLines,
  resolveDuplicateDelivery,
} from './asj-acquisition.helper';
import type {
  AssetJourneyCommitmentDto,
  AssetJourneyReceiptDto,
} from './dto/asj-acquisition.dto';

/**
 * FR-001/FR-002: exact purchase commitment and inspected receipt stages.
 * Neither stage reads or writes `purchase_orders.payment_status`.
 */
@Injectable()
export class AssetJourneyAcquisitionService {
  constructor(private readonly prisma: PrismaService) {}

  async recordCommitment(
    actorId: string,
    requisitionId: string,
    dto: AssetJourneyCommitmentDto,
  ) {
    const scope = await resolveJourneyScope(
      this.prisma,
      actorId,
      'procurement.commitment.record',
      dto.organizationId,
    );
    const digest = intentDigest({ requisitionId, ...dto });
    const where = scopeWhere(scope);
    const replay = await this.prisma.purchase_commitments.findFirst({
      where: { ...where, intent_id: dto.intent_id },
    });
    if (assertIntentReplay(replay, digest)) return replay;
    const requisition = await this.prisma.purchase_requisitions.findFirst({
      where: { id: requisitionId, ...where },
      select: { status: true, requested_by: true, approved_by: true },
    });
    if (!requisition) {
      throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Not found');
    }
    const approvedBy = assertCommitmentApproval(requisition);
    return this.prisma.$transaction(async (tx) => {
      const row = await tx.purchase_commitments.create({
        data: {
          ...where,
          requisition_id: requisitionId,
          line_ref: dto.lineRef,
          order_ref: dto.orderRef,
          quantity: new Prisma.Decimal(dto.quantity),
          unit: dto.unit,
          amount: new Prisma.Decimal(dto.amount),
          currency: dto.currency.toUpperCase(),
          approved_by: approvedBy,
          recorded_by: actorId,
          intent_id: dto.intent_id,
          request_digest: digest,
        },
      });
      await writeJourneyAudit(
        tx,
        scope,
        'acquisition.commitment.recorded',
        'purchase_commitment',
        row.id,
      );
      return row;
    });
  }

  async recordReceipt(actorId: string, dto: AssetJourneyReceiptDto) {
    const scope = await resolveJourneyScope(
      this.prisma,
      actorId,
      'asset.receipt.record',
      dto.organizationId,
    );
    const where = scopeWhere(scope);
    const digest = intentDigest({ ...dto, intent_id: undefined });
    const byIntent = await this.prisma.asset_receipts.findFirst({
      where: { ...where, intent_id: dto.intent_id },
    });
    if (byIntent) {
      assertIntentReplay(byIntent, digest);
      return this.receiptView(where, byIntent.id, true);
    }
    const duplicate = resolveDuplicateDelivery(
      await this.prisma.asset_receipts.findFirst({
        where: {
          ...where,
          commitment_id: dto.commitmentId,
          delivery_ref: dto.deliveryRef,
        },
        select: { id: true, request_digest: true },
      }),
      digest,
    );
    if (duplicate) return this.receiptView(where, duplicate.replayOf, true);
    const commitment = await this.prisma.purchase_commitments.findFirst({
      where: { ...where, id: dto.commitmentId },
    });
    if (!commitment) {
      throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Not found');
    }
    assertUnitMatches(commitment.unit, dto.unit);
    return this.prisma.$transaction(async (tx) => {
      const accepted = await tx.asset_receipt_lines.aggregate({
        where: {
          ...where,
          line_kind: 'ACCEPTED',
          receipt_id: {
            in: (
              await tx.asset_receipts.findMany({
                where: { ...where, commitment_id: commitment.id },
                select: { id: true },
                take: 1000,
              })
            ).map((r) => r.id),
          },
        },
        _sum: { quantity: true },
      });
      const lines = planReceiptLines({
        committed: commitment.quantity,
        previouslyAccepted: accepted._sum.quantity ?? new Prisma.Decimal(0),
        delivered: new Prisma.Decimal(dto.deliveredQuantity),
        refused: new Prisma.Decimal(dto.refusedQuantity ?? '0'),
        refusalReason: dto.refusalReason,
        excessPolicy: dto.excessPolicy ?? 'REFUSE',
        excessReason: dto.excessReason,
      });
      const receipt = await tx.asset_receipts.create({
        data: {
          ...where,
          commitment_id: commitment.id,
          delivery_ref: dto.deliveryRef,
          order_ref: commitment.order_ref,
          inspected_by: actorId,
          recorded_by: actorId,
          intent_id: dto.intent_id,
          request_digest: digest,
          received_at: new Date(dto.receivedAt),
        },
      });
      await tx.asset_receipt_lines.createMany({
        data: lines.map((line) => ({
          ...where,
          receipt_id: receipt.id,
          line_kind: line.kind,
          quantity: line.quantity,
          unit: commitment.unit,
          reason: line.reason,
        })),
      });
      const refused = lines.some((l) => l.kind === 'REFUSED');
      await writeJourneyAudit(
        tx,
        scope,
        refused ? 'asset.receipt.refused' : 'asset.receipt.recorded',
        'asset_receipt',
        receipt.id,
      );
      return { receipt, lines, replayed: false };
    });
  }

  private async receiptView(
    where: { tenant_id: string; organization_id: string },
    receiptId: string,
    replayed: boolean,
  ) {
    const receipt = await this.prisma.asset_receipts.findFirst({
      where: { ...where, id: receiptId },
    });
    const lines = await this.prisma.asset_receipt_lines.findMany({
      where: { ...where, receipt_id: receiptId },
      take: 10,
    });
    return { receipt, lines, replayed };
  }
}
