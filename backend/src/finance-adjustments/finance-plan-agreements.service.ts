import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { FinanceAdjustmentsPrincipal } from './finance-adjustments-admission.guard';
import {
  FinanceAdjustmentsMissedInstallmentDto,
  FinanceAdjustmentsPlanResponseDto,
  FinanceAdjustmentsProposePlanDto,
  FinanceAdjustmentsRenegotiatePlanDto,
} from './dto/finance-adjustments-plan.dto';
import { FinanceAdjustmentsIntentOnlyDto } from './dto/finance-adjustments-policy.dto';
import {
  commitOnce,
  semanticDigest,
  writeFinanceAdjustmentsAudit,
} from './finance-adjustments-intent.helper';
import {
  assertLearnerInLeaf,
  assertPayerForLearner,
  leafWhere,
  notInScope,
} from './finance-adjustments-scope.helper';
import {
  derivePlanState,
  transition,
  type PlanEvent,
} from './finance-plan-state.helper';
import {
  appendPlanEvent,
  createPlanTerms,
  planResponse,
} from './finance-plan-agreements.helper';

type Tx = Prisma.TransactionClient;

/** Explicit agreement, review and renegotiation; prior terms are never edited. */
@Injectable()
export class FinancePlanAgreementsService {
  constructor(private readonly prisma: PrismaService) {}

  async propose(
    p: FinanceAdjustmentsPrincipal,
    dto: FinanceAdjustmentsProposePlanDto,
  ) {
    const digest = semanticDigest(p, dto);
    return this.commitEvent(p, dto.intent_id, digest, async (tx) => {
      await assertLearnerInLeaf(tx, p, dto.student_id);
      await assertPayerForLearner(tx, p, dto.student_id, dto.payer_ref);
      const plan = await createPlanTerms(tx, p, dto, dto.installments, null);
      return { planId: plan.id, event: 'proposed' as const };
    });
  }

  async accept(
    p: FinanceAdjustmentsPrincipal,
    id: string,
    dto: FinanceAdjustmentsIntentOnlyDto,
  ) {
    const digest = semanticDigest(p, dto, id);
    return this.commitEvent(p, dto.intent_id, digest, async (tx) => {
      const plan = await this.load(tx, p, id);
      // PAYER-TEXT-1: payer text identifies nobody, so nobody can accept it.
      const payer =
        plan.payer_ref === null
          ? null
          : await tx.guardians.findFirst({
              where: { id: plan.payer_ref, tenant_id: p.tenantId },
              select: { user_id: true },
            });
      // Acceptance is the payer's own recorded act; staff cannot accept for them.
      if (!payer?.user_id || payer.user_id !== p.actorId) {
        throw new DomainException(
          ErrorCode.FINANCE_SAME_ACTOR,
          'Only the payer can accept this plan',
        );
      }
      transition(await this.state(tx, p, id), 'accepted');
      return { planId: id, event: 'accepted' as const };
    });
  }

  async missed(
    p: FinanceAdjustmentsPrincipal,
    id: string,
    dto: FinanceAdjustmentsMissedInstallmentDto,
  ) {
    const digest = semanticDigest(p, dto, id);
    return this.commitEvent(p, dto.intent_id, digest, async (tx) => {
      await this.load(tx, p, id);
      transition(await this.state(tx, p, id), 'missed_installment');
      return {
        planId: id,
        event: 'missed_installment' as const,
        detail: { due_on: dto.due_on, note: dto.note ?? null },
      };
    });
  }

  async renegotiate(
    p: FinanceAdjustmentsPrincipal,
    id: string,
    dto: FinanceAdjustmentsRenegotiatePlanDto,
  ) {
    const digest = semanticDigest(p, dto, id);
    return this.commitEvent(p, dto.intent_id, digest, async (tx) => {
      const old = await this.load(tx, p, id);
      transition(await this.state(tx, p, id), 'renegotiated');
      const plan = await createPlanTerms(tx, p, old, dto.installments, old.id);
      // The successor starts as a proposal: renegotiated terms also need acceptance.
      await appendPlanEvent(tx, p, plan.id, 'proposed', null, digest);
      return { planId: old.id, event: 'renegotiated' as const };
    });
  }

  private async commitEvent(
    p: FinanceAdjustmentsPrincipal,
    intentId: string,
    digest: string,
    act: (tx: Tx) => Promise<{
      planId: string;
      event: PlanEvent;
      detail?: Prisma.InputJsonValue;
    }>,
  ): Promise<FinanceAdjustmentsPlanResponseDto> {
    const find = () =>
      this.prisma.finance_plan_events.findFirst({
        where: { ...leafWhere(p), intent_id: intentId },
      });
    const { fact, replayed } = await commitOnce(
      digest,
      find,
      () =>
        this.prisma.$transaction(async (tx) => {
          const { planId, event, detail } = await act(tx);
          const row = await appendPlanEvent(
            tx,
            p,
            planId,
            event,
            intentId,
            digest,
            detail,
          );
          await writeFinanceAdjustmentsAudit(
            tx,
            p,
            `finance.plan.${event}`,
            'finance_plan_agreement',
            planId,
            intentId,
          );
          return row;
        }),
      ErrorCode.FINANCE_STATE_INVALID,
    );
    const plan = await this.load(this.prisma, p, fact.agreement_id);
    const successor = await this.prisma.finance_plan_agreements.findFirst({
      where: { ...leafWhere(p), supersedes_id: plan.id },
      select: { id: true },
    });
    const state = await this.state(this.prisma, p, plan.id);
    return {
      ...planResponse(plan, state, replayed),
      successor_id: successor?.id ?? null,
    };
  }

  private async load(db: Tx, p: FinanceAdjustmentsPrincipal, id: string) {
    const plan = await db.finance_plan_agreements.findFirst({
      where: { id, ...leafWhere(p) },
    });
    if (!plan) throw notInScope();
    return plan;
  }

  private async state(db: Tx, p: FinanceAdjustmentsPrincipal, id: string) {
    const events = await db.finance_plan_events.findMany({
      where: { ...leafWhere(p), agreement_id: id },
      orderBy: { created_at: 'asc' },
      select: { event: true },
      take: 500,
    });
    return derivePlanState(events.map((e) => e.event as PlanEvent));
  }
}
