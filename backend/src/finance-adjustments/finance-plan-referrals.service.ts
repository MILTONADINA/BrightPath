import { Inject, Injectable, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { FinanceAdjustmentsPrincipal } from './finance-adjustments-admission.guard';
import {
  FinanceAdjustmentsCreateReferralDto,
  FinanceAdjustmentsReferralDisclosureDto,
  FinanceAdjustmentsReferralResponseDto,
} from './dto/finance-adjustments-referral.dto';
import { FinanceAdjustmentsIntentOnlyDto } from './dto/finance-adjustments-policy.dto';
import { findFinanceAdjustmentsOperation } from './finance-adjustments.catalogue';
import {
  commitOnce,
  semanticDigest,
  writeFinanceAdjustmentsAudit,
  writeFinanceAdjustmentsReadAudit,
} from './finance-adjustments-intent.helper';
import { leafWhere, notInScope } from './finance-adjustments-scope.helper';
import {
  projectReferralDisclosure,
  respondReferral,
} from './finance-plan-referral.helper';
import {
  REFERRAL_ROLE_GRANTS,
  recipientHoldsReferralCapability,
  type ReferralRoleGrants,
} from './finance-plan-referral-recipient.helper';

/**
 * FR-026 (BP-FINANCE-PAYMENT-PLAN-001): a referral and its revocation are
 * appended facts; no plan, plan event or school-access row is written. A
 * recipient reads the REFERRAL_DISCLOSURE_FIELDS allowlist only, while its
 * un-revoked referral exists AND it holds the capability: every read re-queries.
 */
@Injectable()
export class FinancePlanReferralsService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional()
    @Inject(REFERRAL_ROLE_GRANTS)
    private readonly roleGrants?: ReferralRoleGrants,
  ) {}

  async create(
    p: FinanceAdjustmentsPrincipal,
    agreementId: string,
    dto: FinanceAdjustmentsCreateReferralDto,
  ): Promise<FinanceAdjustmentsReferralResponseDto> {
    // The recipient is authorised separately from the actor who refers.
    if (dto.recipient_id === p.actorId) {
      throw new DomainException(
        ErrorCode.FINANCE_SAME_ACTOR,
        'The recipient must differ from the authorising actor',
      );
    }
    const authority = findFinanceAdjustmentsOperation(
      p.operationId,
    )?.capability;
    if (!authority) {
      throw new DomainException(
        ErrorCode.FINANCE_CAPABILITY_DENIED,
        'Not permitted',
      );
    }
    const digest = semanticDigest(p, dto, agreementId);
    const find = () =>
      this.prisma.finance_plan_referrals.findFirst({
        where: { ...leafWhere(p), intent_id: dto.intent_id },
      });
    const { fact, replayed } = await commitOnce(
      digest,
      find,
      async () => {
        // Only a NEW referral needs the recipient's capability (commitOnce
        // answers a replay first); refused as an unknown plan is.
        if (!(await this.holds(p, dto.recipient_id))) throw notInScope();
        return this.prisma.$transaction(async (tx) => {
          const plan = await tx.finance_plan_agreements.findFirst({
            where: { id: agreementId, ...leafWhere(p) },
            select: { id: true },
          });
          if (!plan) throw notInScope();
          const row = await tx.finance_plan_referrals.create({
            data: {
              ...leafWhere(p),
              agreement_id: plan.id,
              purpose: dto.purpose,
              recipient_id: dto.recipient_id,
              authority_capability: authority,
              authorised_by: p.actorId,
              intent_id: dto.intent_id,
              request_digest: digest,
            },
          });
          await writeFinanceAdjustmentsAudit(
            tx,
            p,
            'finance.plan_referral.created',
            'finance_plan_referral',
            row.id,
            dto.intent_id,
          );
          return row;
        });
      },
      ErrorCode.FINANCE_STATE_INVALID,
    );
    return respondReferral(this.prisma, p, fact.id, replayed);
  }

  async revoke(
    p: FinanceAdjustmentsPrincipal,
    id: string,
    dto: FinanceAdjustmentsIntentOnlyDto,
  ): Promise<FinanceAdjustmentsReferralResponseDto> {
    const digest = semanticDigest(p, dto, id);
    const find = () =>
      this.prisma.finance_plan_referral_revocations.findFirst({
        where: { ...leafWhere(p), intent_id: dto.intent_id },
      });
    const { fact, replayed } = await commitOnce(
      digest,
      find,
      () =>
        this.prisma.$transaction(async (tx) => {
          const referral = await tx.finance_plan_referrals.findFirst({
            where: { id, ...leafWhere(p) },
            include: { revocations: { select: { id: true } } },
          });
          if (!referral) throw notInScope();
          if (referral.revocations.length > 0) {
            throw new DomainException(
              ErrorCode.FINANCE_STATE_INVALID,
              'This referral is already revoked',
            );
          }
          const row = await tx.finance_plan_referral_revocations.create({
            data: {
              ...leafWhere(p),
              referral_id: referral.id,
              revoked_by: p.actorId,
              intent_id: dto.intent_id,
              request_digest: digest,
            },
          });
          await writeFinanceAdjustmentsAudit(
            tx,
            p,
            'finance.plan_referral.revoked',
            'finance_plan_referral',
            referral.id,
            dto.intent_id,
          );
          return row;
        }),
      ErrorCode.FINANCE_STATE_INVALID,
    );
    return respondReferral(this.prisma, p, fact.referral_id, replayed);
  }

  /** One not-found for every refusal: unknown, foreign, revoked, not held. */
  async read(
    p: FinanceAdjustmentsPrincipal,
    id: string,
  ): Promise<FinanceAdjustmentsReferralDisclosureDto> {
    const referral = await this.prisma.finance_plan_referrals.findFirst({
      where: {
        id,
        ...leafWhere(p),
        recipient_id: p.actorId,
        revocations: { none: {} },
      },
    });
    if (!referral || !(await this.holds(p, p.actorId))) throw notInScope();
    const plan = await this.prisma.finance_plan_agreements.findFirst({
      where: { id: referral.agreement_id, ...leafWhere(p) },
      select: { student_id: true },
    });
    if (!plan) throw notInScope();
    await writeFinanceAdjustmentsReadAudit(
      this.prisma,
      p,
      'finance.plan_referral.read',
      'finance_plan_referral',
      referral.id,
    );
    return projectReferralDisclosure(referral, plan.student_id);
  }

  private holds(p: FinanceAdjustmentsPrincipal, recipientId: string) {
    return recipientHoldsReferralCapability(
      this.prisma,
      p,
      recipientId,
      this.roleGrants,
    );
  }
}
