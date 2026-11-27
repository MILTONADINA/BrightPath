import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  assertIntentReplay,
  intentDigest,
  resolveJourneyScope,
  scopeWhere,
} from './asj-context.helper';
import {
  assertDisposalState,
  assertEvidenceMatches,
  assertReviewComplete,
  assertSeparationOfDuties,
} from './asj-disposal.helper';
import { requireActivatedClass } from './asj-class-activation.service';
import {
  writeDisposalApproval,
  writeDisposalCompletion,
  writeDisposalRequest,
} from './asj-disposal-writes.helper';
import type {
  AssetJourneyDisposalApprovalDto,
  AssetJourneyDisposalEvidenceDto,
  AssetJourneyDisposalRequestDto,
} from './dto/asj-disposal.dto';

const notFound = () =>
  new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Not found');

/** FR-007 / US-58.4: request with review, SoD approval, evidence and DISPOSED. */
@Injectable()
export class AssetJourneyDisposalService {
  constructor(private readonly prisma: PrismaService) {}

  async request(actorId: string, dto: AssetJourneyDisposalRequestDto) {
    const scope = await resolveJourneyScope(
      this.prisma,
      actorId,
      'asset.disposal.request',
      dto.organizationId,
    );
    const where = scopeWhere(scope);
    const digest = intentDigest({ ...dto });
    const replay = await this.prisma.asset_disposals.findFirst({
      where: { ...where, intent_id: dto.intent_id },
    });
    if (assertIntentReplay(replay, digest)) return replay;
    assertReviewComplete(dto.review);
    const asset = await this.prisma.assets.findFirst({
      where: { ...where, id: dto.assetId },
      select: { custody_version: true, status: true },
    });
    if (!asset) throw notFound();
    if (asset.status === 'disposed') {
      throw new DomainException(
        ErrorCode.ASSET_DISPOSED_TERMINAL,
        'The asset is already disposed.',
      );
    }
    if (asset.custody_version !== dto.baseCustodyVersion) {
      throw new DomainException(
        ErrorCode.ASSET_STALE_CUSTODY,
        'Custody changed.',
      );
    }
    return writeDisposalRequest(
      this.prisma,
      scope,
      where,
      actorId,
      dto,
      digest,
    );
  }

  async approve(
    actorId: string,
    disposalId: string,
    dto: AssetJourneyDisposalApprovalDto,
  ) {
    const scope = await resolveJourneyScope(
      this.prisma,
      actorId,
      'asset.disposal.approve',
      dto.organizationId,
    );
    const where = scopeWhere(scope);
    const replay = await this.prisma.asset_disposal_approvals.findFirst({
      where: { ...where, intent_id: dto.intent_id },
    });
    if (replay) return replay;
    const disposal = await this.prisma.asset_disposals.findFirst({
      where: { ...where, id: disposalId },
    });
    if (!disposal) throw notFound();
    assertSeparationOfDuties(disposal.requested_by, actorId);
    assertDisposalState(disposal.state, 'REVIEWED');
    const nextState = dto.decision === 'APPROVE' ? 'APPROVED' : 'REFUSED';
    return writeDisposalApproval(
      this.prisma,
      scope,
      where,
      actorId,
      dto,
      disposal,
      nextState,
    );
  }

  /** Evidence + accounting reference, then the append-only DISPOSED state. */
  async complete(
    actorId: string,
    disposalId: string,
    dto: AssetJourneyDisposalEvidenceDto,
  ) {
    const scope = await resolveJourneyScope(
      this.prisma,
      actorId,
      'asset.disposal.request',
      dto.organizationId,
    );
    const where = scopeWhere(scope);
    const replay = await this.prisma.asset_disposal_evidence.findFirst({
      where: { ...where, intent_id: dto.intent_id },
    });
    if (replay) return replay;
    const disposal = await this.prisma.asset_disposals.findFirst({
      where: { ...where, id: disposalId },
    });
    if (!disposal) throw notFound();
    assertDisposalState(disposal.state, 'APPROVED');
    assertEvidenceMatches(disposal.method, dto.evidenceKind);
    const asset = await this.prisma.assets.findFirst({
      where: { ...where, id: disposal.asset_id },
      select: { asset_category_id: true },
    });
    if (!asset) throw notFound();
    // Accounting treatment is school policy; without the class inputs it is blocked.
    await requireActivatedClass(
      this.prisma,
      where,
      asset.asset_category_id,
      'disposal',
    );
    return writeDisposalCompletion(
      this.prisma,
      scope,
      where,
      actorId,
      dto,
      disposal,
    );
  }
}
