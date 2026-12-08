import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { lockFinanceTenantWriter } from '../finance/finance-exact-relation-guard.helper';
import type { FinanceAdjustmentsPrincipal } from './finance-adjustments-admission.guard';
import {
  FinanceAdjustmentsAidCreditDto,
  FinanceAdjustmentsAidDecisionDto,
  FinanceAdjustmentsAidRecordResponseDto,
} from './dto/finance-adjustments-aid.dto';
import {
  assertSameCurrency,
  toMinorUnits,
} from './finance-adjustments-money.helper';
import {
  commitOnce,
  semanticDigest,
  writeFinanceAdjustmentsAudit,
} from './finance-adjustments-intent.helper';
import { leafWhere, notInScope } from './finance-adjustments-scope.helper';
import { assertPolicyCurrent } from './aid-intake.service';
import { assertReviewerNotConflicted } from './aid-reviewer-conflict.helper';
import { recordDecisionSponsor } from './aid-award-sponsorship.helper';
import { assertAidObligationHeadroom } from './aid-credit-headroom.helper';

/**
 * BP-AID-DECISION-001 and BP-AID-CREDIT-001 (FR-017, FR-016, US-18.7).
 * A decision is one human-accountable fact per application; an award is never
 * a payment and never edits an invoice balance. A credit is a distinct exact
 * ledger fact drawn from the award's remaining headroom under a row lock.
 */
@Injectable()
export class AidAwardsService {
  constructor(private readonly prisma: PrismaService) {}

  async decide(
    p: FinanceAdjustmentsPrincipal,
    dto: FinanceAdjustmentsAidDecisionDto,
  ): Promise<FinanceAdjustmentsAidRecordResponseDto> {
    const digest = semanticDigest(p, dto);
    const find = () =>
      this.prisma.aid_decisions.findFirst({
        where: { ...leafWhere(p), intent_id: dto.intent_id },
      });
    const { fact, replayed } = await commitOnce(
      digest,
      find,
      () =>
        this.prisma.$transaction(async (tx) => {
          const app = await tx.aid_applications.findFirst({
            where: { id: dto.application_id, ...leafWhere(p) },
          });
          if (!app) throw notInScope();
          assertReviewerNotConflicted(p.actorId, app);
          const policy = await assertPolicyCurrent(tx, p, app.policy_id);
          const award = toMinorUnits(dto.award, policy.currency);
          if ((dto.outcome === 'award') !== award > 0n) {
            throw new DomainException(
              ErrorCode.FINANCE_STATE_INVALID,
              'Award amount does not match the outcome',
            );
          }
          if (award > 0n) {
            await tx.$queryRaw`SELECT id FROM public.aid_policies
              WHERE id = ${policy.id}::uuid AND tenant_id = ${p.tenantId}::uuid
                AND organization_id = ${p.organizationId}::uuid FOR UPDATE`;
            const used = await tx.aid_decisions.aggregate({
              where: { ...leafWhere(p), policy_id: policy.id },
              _sum: { award_minor: true },
            });
            if ((used._sum.award_minor ?? 0n) + award > policy.budget_minor) {
              throw new DomainException(
                ErrorCode.FINANCE_HEADROOM_EXCEEDED,
                'Award exceeds the remaining aid budget',
              );
            }
          }
          const row = await tx.aid_decisions.create({
            data: {
              ...leafWhere(p),
              application_id: app.id,
              policy_id: policy.id,
              outcome: dto.outcome,
              award_minor: award,
              currency: policy.currency,
              reason: dto.reason,
              notice_ref: dto.notice_ref,
              decided_by: p.actorId,
              intent_id: dto.intent_id,
              request_digest: digest,
            },
          });
          await writeFinanceAdjustmentsAudit(
            tx,
            p,
            'aid.decision.recorded',
            'aid_decision',
            row.id,
            dto.intent_id,
          );
          if (dto.sponsor_relationship_id) {
            await recordDecisionSponsor(tx, p, {
              dto,
              awardId: row.id,
              studentId: app.student_id,
              digest,
            });
          }
          return row;
        }),
      ErrorCode.FINANCE_STATE_INVALID,
    );
    return { id: fact.id, record: 'decision', state: fact.outcome, replayed };
  }

  async applyCredit(
    p: FinanceAdjustmentsPrincipal,
    dto: FinanceAdjustmentsAidCreditDto,
  ): Promise<FinanceAdjustmentsAidRecordResponseDto> {
    const amount = toMinorUnits(dto.amount, dto.currency);
    if (amount <= 0n) {
      throw new DomainException(
        ErrorCode.FINANCE_AMOUNT_NOT_REPRESENTABLE,
        'Amount must be greater than zero',
      );
    }
    const digest = semanticDigest(p, dto);
    const find = () =>
      this.prisma.aid_credits.findFirst({
        where: { ...leafWhere(p), intent_id: dto.intent_id },
      });
    const { fact, replayed } = await commitOnce(digest, find, () =>
      this.prisma.$transaction(async (tx) => {
        await lockFinanceTenantWriter(tx, p.tenantId);
        const locked = await tx.$queryRaw<
          Array<{ id: string }>
        >`SELECT id FROM public.aid_decisions
          WHERE id = ${dto.decision_id}::uuid AND tenant_id = ${p.tenantId}::uuid
            AND organization_id = ${p.organizationId}::uuid FOR UPDATE`;
        if (locked.length !== 1) throw notInScope();
        const decision = await tx.aid_decisions.findFirst({
          where: { id: dto.decision_id, ...leafWhere(p) },
          include: { application: { select: { student_id: true } } },
        });
        if (!decision) throw notInScope();
        if (decision.outcome !== 'award') {
          throw new DomainException(
            ErrorCode.FINANCE_STATE_INVALID,
            'Decision carries no award',
          );
        }
        assertSameCurrency(decision.currency, dto.currency);
        await assertAidObligationHeadroom(
          tx,
          p,
          dto,
          decision.application.student_id,
        );
        const redeemed = await tx.aid_credits.aggregate({
          where: { ...leafWhere(p), decision_id: decision.id },
          _sum: { amount_minor: true },
        });
        if (
          (redeemed._sum.amount_minor ?? 0n) + amount >
          decision.award_minor
        ) {
          throw new DomainException(
            ErrorCode.FINANCE_HEADROOM_EXCEEDED,
            'Credit exceeds the remaining award',
          );
        }
        const row = await tx.aid_credits.create({
          data: {
            ...leafWhere(p),
            decision_id: decision.id,
            obligation_id: dto.obligation_id,
            amount_minor: amount,
            currency: dto.currency,
            applied_by: p.actorId,
            intent_id: dto.intent_id,
            request_digest: digest,
          },
        });
        await writeFinanceAdjustmentsAudit(
          tx,
          p,
          'aid.credit.applied',
          'aid_credit',
          row.id,
          dto.intent_id,
        );
        return row;
      }),
    );
    return { id: fact.id, record: 'credit', state: 'applied', replayed };
  }
}
