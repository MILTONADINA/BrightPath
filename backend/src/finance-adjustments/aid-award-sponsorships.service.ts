import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { FinanceAdjustmentsPrincipal } from './finance-adjustments-admission.guard';
import {
  FinanceAdjustmentsAidRecordResponseDto,
  FinanceAdjustmentsAidSponsorLinkDto,
} from './dto/finance-adjustments-aid.dto';
import { FinanceAdjustmentsIntentOnlyDto } from './dto/finance-adjustments-policy.dto';
import {
  commitOnce,
  semanticDigest,
  writeFinanceAdjustmentsAudit,
} from './finance-adjustments-intent.helper';
import { leafWhere, notInScope } from './finance-adjustments-scope.helper';
import {
  assertAwardOutcome,
  recordSponsorship,
} from './aid-award-sponsorship.helper';

/**
 * FR-016 (BP-AID-CREDIT-001): record which sponsor relationship funded ONE
 * existing award. The link changes no amount, credit, balance or ledger row.
 * Exactly once: the same intent replays the committed row; the same
 * (award, relationship) under another intent is refused; two concurrent first
 * writes meet the unique (award, relationship) and (tenant, intent) indexes
 * and the loser replays the winner or is refused. A wrong link is corrected by
 * revoking it (an appended fact), never by changing or deleting the row.
 */
@Injectable()
export class AidAwardSponsorshipsService {
  constructor(private readonly prisma: PrismaService) {}

  async link(
    p: FinanceAdjustmentsPrincipal,
    awardId: string,
    dto: FinanceAdjustmentsAidSponsorLinkDto,
  ): Promise<FinanceAdjustmentsAidRecordResponseDto> {
    const digest = semanticDigest(p, dto, awardId);
    const find = () =>
      this.prisma.aid_award_sponsorships.findFirst({
        where: { ...leafWhere(p), intent_id: dto.intent_id },
      });
    const { fact, replayed } = await commitOnce(
      digest,
      find,
      () =>
        this.prisma.$transaction(async (tx) => {
          const award = await tx.aid_decisions.findFirst({
            where: { id: awardId, ...leafWhere(p) },
            include: { application: { select: { student_id: true } } },
          });
          if (!award) throw notInScope();
          assertAwardOutcome(award.outcome);
          const existing = await tx.aid_award_sponsorships.findFirst({
            where: {
              ...leafWhere(p),
              award_id: award.id,
              sponsor_relationship_id: dto.sponsor_relationship_id,
            },
            select: { id: true },
          });
          if (existing) {
            throw new DomainException(
              ErrorCode.FINANCE_STATE_INVALID,
              'This award is already linked to that sponsor relationship',
            );
          }
          return recordSponsorship(tx, p, {
            awardId: award.id,
            relationshipId: dto.sponsor_relationship_id,
            studentId: award.application.student_id,
            intentId: dto.intent_id,
            digest,
          });
        }),
      ErrorCode.FINANCE_STATE_INVALID,
    );
    return { id: fact.id, record: 'sponsorship', state: 'linked', replayed };
  }

  /**
   * Revoke ONE link by appending a revocation fact; the link row, the award and
   * every credit are untouched. A replay returns the first answer, a second
   * revocation of the link is refused, and an unknown link or one of another
   * tenant or school is the not-found answer. Every sponsor read excludes the
   * link at the next request.
   */
  async revoke(
    p: FinanceAdjustmentsPrincipal,
    id: string,
    dto: FinanceAdjustmentsIntentOnlyDto,
  ): Promise<FinanceAdjustmentsAidRecordResponseDto> {
    const digest = semanticDigest(p, dto, id);
    const find = () =>
      this.prisma.aid_award_sponsorship_revocations.findFirst({
        where: { ...leafWhere(p), intent_id: dto.intent_id },
      });
    const { fact, replayed } = await commitOnce(
      digest,
      find,
      () =>
        this.prisma.$transaction(async (tx) => {
          const link = await tx.aid_award_sponsorships.findFirst({
            where: { id, ...leafWhere(p) },
            include: { revocations: { select: { id: true } } },
          });
          if (!link) throw notInScope();
          if (link.revocations.length > 0) {
            throw new DomainException(
              ErrorCode.FINANCE_STATE_INVALID,
              'This sponsor link is already revoked',
            );
          }
          const row = await tx.aid_award_sponsorship_revocations.create({
            data: {
              ...leafWhere(p),
              sponsorship_id: link.id,
              revoked_by: p.actorId,
              intent_id: dto.intent_id,
              request_digest: digest,
            },
          });
          await writeFinanceAdjustmentsAudit(
            tx,
            p,
            'aid.award.sponsorship_revoked',
            'aid_award_sponsorship',
            link.id,
            dto.intent_id,
          );
          return row;
        }),
      ErrorCode.FINANCE_STATE_INVALID,
    );
    return {
      id: fact.sponsorship_id,
      record: 'sponsorship',
      state: 'revoked',
      replayed,
    };
  }
}
