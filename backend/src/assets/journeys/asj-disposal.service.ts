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
  assertDisposalState,
  assertEvidenceMatches,
  assertReviewComplete,
  assertSeparationOfDuties,
} from './asj-disposal.helper';
import { requireActivatedClass } from './asj-class-activation.service';
import type {
  AssetJourneyDisposalApprovalDto,
  AssetJourneyDisposalEvidenceDto,
  AssetJourneyDisposalRequestDto,
} from './dto/asj-disposal.dto';

const notFound = () => new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Not found');

/** FR-007 / US-58.4: request with review, SoD approval, evidence and DISPOSED. */
@Injectable()
export class AssetJourneyDisposalService {
  constructor(private readonly prisma: PrismaService) {}

  async request(actorId: string, dto: AssetJourneyDisposalRequestDto) {
    const scope = await resolveJourneyScope(this.prisma, actorId, 'asset.disposal.request', dto.organizationId);
    const where = scopeWhere(scope);
    const digest = intentDigest({ ...dto });
    const replay = await this.prisma.asset_disposals.findFirst({ where: { ...where, intent_id: dto.intent_id } });
    if (assertIntentReplay(replay, digest)) return replay;
    assertReviewComplete(dto.review);
    const asset = await this.prisma.assets.findFirst({
      where: { ...where, id: dto.assetId },
      select: { custody_version: true, status: true },
    });
    if (!asset) throw notFound();
    if (asset.status === 'disposed') {
      throw new DomainException(ErrorCode.ASSET_DISPOSED_TERMINAL, 'The asset is already disposed.');
    }
    if (asset.custody_version !== dto.baseCustodyVersion) {
      throw new DomainException(ErrorCode.ASSET_STALE_CUSTODY, 'Custody changed.');
    }
    return this.prisma.$transaction(async (tx) => {
      const row = await tx.asset_disposals.create({
        data: {
          ...where,
          asset_id: dto.assetId,
          method: dto.method,
          state: 'REVIEWED',
          requested_by: actorId,
          reason: dto.reason,
          valuation_reviewed: true,
          data_reviewed: true,
          safety_reviewed: true,
          reviewed_by: actorId,
          base_custody_version: dto.baseCustodyVersion,
          intent_id: dto.intent_id,
          request_digest: digest,
        },
      });
      await writeJourneyAudit(tx, scope, 'asset.disposal.requested', 'asset_disposal', row.id);
      return row;
    });
  }

  async approve(actorId: string, disposalId: string, dto: AssetJourneyDisposalApprovalDto) {
    const scope = await resolveJourneyScope(this.prisma, actorId, 'asset.disposal.approve', dto.organizationId);
    const where = scopeWhere(scope);
    const replay = await this.prisma.asset_disposal_approvals.findFirst({ where: { ...where, intent_id: dto.intent_id } });
    if (replay) return replay;
    const disposal = await this.prisma.asset_disposals.findFirst({ where: { ...where, id: disposalId } });
    if (!disposal) throw notFound();
    assertSeparationOfDuties(disposal.requested_by, actorId);
    assertDisposalState(disposal.state, 'REVIEWED');
    const nextState = dto.decision === 'APPROVE' ? 'APPROVED' : 'REFUSED';
    return this.prisma.$transaction(async (tx) => {
      const moved = await tx.asset_disposals.updateMany({
        where: { ...where, id: disposal.id, state: 'REVIEWED', version: disposal.version },
        data: { state: nextState, version: { increment: 1 }, updated_at: new Date() },
      });
      if (moved.count !== 1) throw new DomainException(ErrorCode.ASSET_INTENT_CONFLICT, 'Disposal changed.');
      const row = await tx.asset_disposal_approvals.create({
        data: {
          ...where,
          disposal_id: disposal.id,
          approver_id: actorId,
          requested_by: disposal.requested_by,
          decision: dto.decision,
          intent_id: dto.intent_id,
        },
      });
      await writeJourneyAudit(tx, scope, 'asset.disposal.approved', 'asset_disposal', disposal.id, {
        decision: dto.decision,
      });
      return row;
    });
  }

  /** Evidence + accounting reference, then the append-only DISPOSED state. */
  async complete(actorId: string, disposalId: string, dto: AssetJourneyDisposalEvidenceDto) {
    const scope = await resolveJourneyScope(this.prisma, actorId, 'asset.disposal.request', dto.organizationId);
    const where = scopeWhere(scope);
    const replay = await this.prisma.asset_disposal_evidence.findFirst({ where: { ...where, intent_id: dto.intent_id } });
    if (replay) return replay;
    const disposal = await this.prisma.asset_disposals.findFirst({ where: { ...where, id: disposalId } });
    if (!disposal) throw notFound();
    assertDisposalState(disposal.state, 'APPROVED');
    assertEvidenceMatches(disposal.method, dto.evidenceKind);
    const asset = await this.prisma.assets.findFirst({
      where: { ...where, id: disposal.asset_id },
      select: { asset_category_id: true },
    });
    if (!asset) throw notFound();
    // Accounting treatment is school policy; without the class inputs it is blocked.
    await requireActivatedClass(this.prisma, where, asset.asset_category_id, 'disposal');
    return this.prisma.$transaction(async (tx) => {
      const cas = await tx.assets.updateMany({
        where: { ...where, id: disposal.asset_id, custody_version: disposal.base_custody_version },
        data: { status: 'disposed', assigned_to: null, custody_version: { increment: 1 }, updated_at: new Date() },
      });
      if (cas.count !== 1) throw new DomainException(ErrorCode.ASSET_STALE_CUSTODY, 'Custody changed.');
      const evidence = await tx.asset_disposal_evidence.create({
        data: {
          ...where,
          disposal_id: disposal.id,
          evidence_kind: dto.evidenceKind,
          evidence_ref: dto.evidenceRef,
          proceeds_amount: dto.proceedsAmount ? new Prisma.Decimal(dto.proceedsAmount) : null,
          proceeds_currency: dto.proceedsCurrency ?? null,
          accounting_ref: dto.accountingRef,
          recorded_by: actorId,
          intent_id: dto.intent_id,
        },
      });
      await tx.asset_disposals.updateMany({
        where: { ...where, id: disposal.id, state: 'APPROVED' },
        data: { state: 'DISPOSED', version: { increment: 1 }, updated_at: new Date() },
      });
      await writeJourneyAudit(tx, scope, 'asset.disposal.completed', 'asset_disposal', disposal.id);
      return evidence;
    });
  }
}
