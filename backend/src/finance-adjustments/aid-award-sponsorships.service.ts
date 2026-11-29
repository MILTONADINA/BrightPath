import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { FinanceAdjustmentsPrincipal } from './finance-adjustments-admission.guard';
import {
  FinanceAdjustmentsAidRecordResponseDto,
  FinanceAdjustmentsAidSponsorLinkDto,
} from './dto/finance-adjustments-aid.dto';
import {
  commitOnce,
  semanticDigest,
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
 * and the loser replays the winner or is refused.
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
}
