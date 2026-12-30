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
  assertForwardCorrection,
  decideReversal,
  refuseReversal,
} from './asj-disposal.helper';
import type {
  AssetJourneyDisposalCorrectionDto,
  AssetJourneyDisposalReversalDto,
} from './dto/asj-disposal.dto';

const notFound = () =>
  new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Not found');

/** FR-008: authorized reversal when custody is recoverable, else forward correction. */
@Injectable()
export class AssetJourneyDisposalCorrectionsService {
  constructor(private readonly prisma: PrismaService) {}

  async reverse(
    actorId: string,
    disposalId: string,
    dto: AssetJourneyDisposalReversalDto,
  ) {
    const scope = await resolveJourneyScope(
      this.prisma,
      actorId,
      'asset.disposal.reverse',
      dto.organizationId,
    );
    const where = scopeWhere(scope);
    const digest = intentDigest({ disposalId, ...dto });
    const replay = await this.prisma.asset_disposal_corrections.findFirst({
      where: { ...where, intent_id: dto.intent_id },
    });
    if (assertIntentReplay(replay, digest)) return replay;
    const disposal = await this.prisma.asset_disposals.findFirst({
      where: { ...where, id: disposalId },
    });
    if (!disposal) throw notFound();
    const decision = decideReversal({
      state: disposal.state,
      method: disposal.method,
      custodyRecoverable: dto.custodyRecoverable,
      custodyVerificationRef: dto.custodyVerificationRef,
    });
    if (decision.kind !== 'REVERSE') throw refuseReversal();
    return this.prisma.$transaction(async (tx) => {
      // The correction row and REVERSED state must exist before the status
      // update: the database trigger admits leaving `disposed` only then.
      const row = await tx.asset_disposal_corrections.create({
        data: {
          ...where,
          disposal_id: disposal.id,
          kind: 'REVERSAL',
          accounting_ref: dto.accountingRef,
          reason: dto.reason,
          actor_id: actorId,
          intent_id: dto.intent_id,
          request_digest: digest,
        },
      });
      const moved = await tx.asset_disposals.updateMany({
        where: {
          ...where,
          id: disposal.id,
          state: 'DISPOSED',
          version: disposal.version,
        },
        data: {
          state: 'REVERSED',
          version: { increment: 1 },
          updated_at: new Date(),
        },
      });
      if (moved.count !== 1)
        throw new DomainException(
          ErrorCode.ASSET_INTENT_CONFLICT,
          'Disposal changed.',
        );
      await tx.assets.updateMany({
        where: { ...where, id: disposal.asset_id, status: 'disposed' },
        data: {
          status: 'in_use',
          custody_version: { increment: 1 },
          updated_at: new Date(),
        },
      });
      await writeJourneyAudit(
        tx,
        scope,
        'asset.disposal.reversed',
        'asset_disposal',
        disposal.id,
      );
      return row;
    });
  }

  /** Classification/value correction; the asset stays disposed and unavailable. */
  async correct(
    actorId: string,
    disposalId: string,
    dto: AssetJourneyDisposalCorrectionDto,
  ) {
    const scope = await resolveJourneyScope(
      this.prisma,
      actorId,
      'asset.disposal.correct',
      dto.organizationId,
    );
    const where = scopeWhere(scope);
    const digest = intentDigest({ disposalId, ...dto });
    const replay = await this.prisma.asset_disposal_corrections.findFirst({
      where: { ...where, intent_id: dto.intent_id },
    });
    if (assertIntentReplay(replay, digest)) return replay;
    const disposal = await this.prisma.asset_disposals.findFirst({
      where: { ...where, id: disposalId },
    });
    if (!disposal) throw notFound();
    assertForwardCorrection({
      state: disposal.state,
      classification: dto.classification,
      valueAmount: dto.valueAmount,
      valueCurrency: dto.valueCurrency,
    });
    return this.prisma.$transaction(async (tx) => {
      const row = await tx.asset_disposal_corrections.create({
        data: {
          ...where,
          disposal_id: disposal.id,
          kind: 'FORWARD',
          classification: dto.classification ?? null,
          value_amount: dto.valueAmount
            ? new Prisma.Decimal(dto.valueAmount)
            : null,
          value_currency: dto.valueCurrency ?? null,
          accounting_ref: dto.accountingRef,
          reason: dto.reason,
          actor_id: actorId,
          intent_id: dto.intent_id,
          request_digest: digest,
        },
      });
      await writeJourneyAudit(
        tx,
        scope,
        'asset.disposal.corrected',
        'asset_disposal',
        disposal.id,
      );
      return row;
    });
  }
}
