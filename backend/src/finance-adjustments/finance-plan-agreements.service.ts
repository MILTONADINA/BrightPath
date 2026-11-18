import { Injectable } from '@nestjs/common';
import { Prisma, type finance_plan_agreements } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { FinanceAdjustmentsPrincipal } from './finance-adjustments-admission.guard';
import {
  FinanceAdjustmentsMissedInstallmentDto,
  FinanceAdjustmentsPlanInstallmentDto,
  FinanceAdjustmentsPlanResponseDto,
  FinanceAdjustmentsProposePlanDto,
  FinanceAdjustmentsRenegotiatePlanDto,
} from './dto/finance-adjustments-plan.dto';
import { FinanceAdjustmentsIntentOnlyDto } from './dto/finance-adjustments-policy.dto';
import { fromMinorUnits, toMinorUnits } from './finance-adjustments-money.helper';
import { commitOnce, semanticDigest, writeFinanceAdjustmentsAudit } from './finance-adjustments-intent.helper';
import { assertLearnerInLeaf, assertPayerForLearner, leafWhere, notInScope } from './finance-adjustments-scope.helper';
import { derivePlanState, transition, type PlanEvent } from './finance-plan-state.helper';

type Tx = Prisma.TransactionClient;

/** Explicit agreement, review and renegotiation; prior terms are never edited. */
@Injectable()
export class FinancePlanAgreementsService {
  constructor(private readonly prisma: PrismaService) {}

  async propose(p: FinanceAdjustmentsPrincipal, dto: FinanceAdjustmentsProposePlanDto) {
    const digest = semanticDigest(p, dto);
    return this.commitEvent(p, dto.intent_id, digest, async (tx) => {
      await assertLearnerInLeaf(tx, p, dto.student_id);
      await assertPayerForLearner(tx, p, dto.student_id, dto.payer_ref);
      const plan = await this.createTerms(tx, p, dto, dto.installments, null);
      return { planId: plan.id, event: 'proposed' as const };
    });
  }

  async accept(p: FinanceAdjustmentsPrincipal, id: string, dto: FinanceAdjustmentsIntentOnlyDto) {
    const digest = semanticDigest(p, dto, id);
    return this.commitEvent(p, dto.intent_id, digest, async (tx) => {
      const plan = await this.load(tx, p, id);
      const payer = await tx.guardians.findFirst({
        where: { id: plan.payer_ref, tenant_id: p.tenantId },
        select: { user_id: true },
      });
      // Acceptance is the payer's own recorded act; staff cannot accept for them.
      if (!payer?.user_id || payer.user_id !== p.actorId) {
        throw new DomainException(ErrorCode.FINANCE_SAME_ACTOR, 'Only the payer can accept this plan');
      }
      transition(await this.state(tx, p, id), 'accepted');
      return { planId: id, event: 'accepted' as const };
    });
  }

  async missed(p: FinanceAdjustmentsPrincipal, id: string, dto: FinanceAdjustmentsMissedInstallmentDto) {
    const digest = semanticDigest(p, dto, id);
    return this.commitEvent(p, dto.intent_id, digest, async (tx) => {
      await this.load(tx, p, id);
      transition(await this.state(tx, p, id), 'missed_installment');
      return { planId: id, event: 'missed_installment' as const, detail: { due_on: dto.due_on, note: dto.note ?? null } };
    });
  }

  async renegotiate(p: FinanceAdjustmentsPrincipal, id: string, dto: FinanceAdjustmentsRenegotiatePlanDto) {
    const digest = semanticDigest(p, dto, id);
    return this.commitEvent(p, dto.intent_id, digest, async (tx) => {
      const old = await this.load(tx, p, id);
      transition(await this.state(tx, p, id), 'renegotiated');
      const plan = await this.createTerms(tx, p, old, dto.installments, old.id);
      // The successor starts as a proposal: renegotiated terms also need acceptance.
      await this.appendEvent(tx, p, plan.id, 'proposed', null, digest);
      return { planId: old.id, event: 'renegotiated' as const };
    });
  }

  private async commitEvent(
    p: FinanceAdjustmentsPrincipal,
    intentId: string,
    digest: string,
    act: (tx: Tx) => Promise<{ planId: string; event: PlanEvent; detail?: Prisma.InputJsonValue }>,
  ): Promise<FinanceAdjustmentsPlanResponseDto> {
    const find = () =>
      this.prisma.finance_plan_events.findFirst({ where: { ...leafWhere(p), intent_id: intentId } });
    const { fact, replayed } = await commitOnce(
      digest,
      find,
      () =>
        this.prisma.$transaction(async (tx) => {
          const { planId, event, detail } = await act(tx);
          const row = await this.appendEvent(tx, p, planId, event, intentId, digest, detail);
          await writeFinanceAdjustmentsAudit(tx, p, `finance.plan.${event}`, 'finance_plan_agreement', planId, intentId);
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
    return { ...this.toResponse(plan, state, replayed), successor_id: successor?.id ?? null };
  }

  private appendEvent(
    tx: Tx,
    p: FinanceAdjustmentsPrincipal,
    agreementId: string,
    event: PlanEvent,
    intentId: string | null,
    digest: string,
    detail?: Prisma.InputJsonValue,
  ) {
    return tx.finance_plan_events.create({
      data: {
        ...leafWhere(p),
        agreement_id: agreementId,
        event,
        actor_id: p.actorId,
        intent_id: intentId,
        request_digest: digest,
        detail: detail ?? Prisma.JsonNull,
      },
    });
  }

  private async createTerms(
    tx: Tx,
    p: FinanceAdjustmentsPrincipal,
    base: { student_id: string; payer_ref: string; currency: string },
    installments: FinanceAdjustmentsPlanInstallmentDto[],
    supersedesId: string | null,
  ) {
    const minor = installments.map((i) => ({ due_on: i.due_on, amount_minor: toMinorUnits(i.amount, base.currency).toString() }));
    const total = minor.reduce((acc, i) => acc + BigInt(i.amount_minor), 0n);
    return tx.finance_plan_agreements.create({
      data: {
        ...leafWhere(p),
        student_id: base.student_id,
        payer_ref: base.payer_ref,
        currency: base.currency,
        total_minor: total,
        installments: minor,
        supersedes_id: supersedesId,
        proposed_by: p.actorId,
      },
    });
  }

  private async load(db: Tx, p: FinanceAdjustmentsPrincipal, id: string) {
    const plan = await db.finance_plan_agreements.findFirst({ where: { id, ...leafWhere(p) } });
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

  private toResponse(plan: finance_plan_agreements, state: string, replayed: boolean): FinanceAdjustmentsPlanResponseDto {
    const installments = (plan.installments as Array<{ due_on: string; amount_minor: string }>).map((i) => ({
      due_on: i.due_on,
      amount: fromMinorUnits(BigInt(i.amount_minor), plan.currency),
    }));
    return {
      id: plan.id,
      state,
      supersedes_id: plan.supersedes_id,
      currency: plan.currency,
      total_minor: plan.total_minor.toString(),
      installments,
      successor_id: null,
      replayed,
    };
  }
}
