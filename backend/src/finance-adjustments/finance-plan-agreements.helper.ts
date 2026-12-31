import { Prisma, type finance_plan_agreements } from '@prisma/client';
import type { FinanceAdjustmentsPrincipal } from './finance-adjustments-admission.guard';
import {
  FinanceAdjustmentsPlanInstallmentDto,
  FinanceAdjustmentsPlanResponseDto,
} from './dto/finance-adjustments-plan.dto';
import {
  fromMinorUnits,
  toMinorUnits,
} from './finance-adjustments-money.helper';
import { leafWhere } from './finance-adjustments-scope.helper';
import type { PlanEvent } from './finance-plan-state.helper';

type Tx = Prisma.TransactionClient;

// Moved verbatim from FinancePlanAgreementsService (appendEvent, createTerms,
// toResponse). Each write runs on the transaction client it is given.

/** Appends one plan event row on the caller's transaction client. */
export function appendPlanEvent(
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

/** Creates one immutable plan-terms row on the caller's transaction client. */
export async function createPlanTerms(
  tx: Tx,
  p: FinanceAdjustmentsPrincipal,
  base: {
    student_id: string;
    payer_ref: string | null;
    payer_text?: string | null;
    currency: string;
  },
  installments: FinanceAdjustmentsPlanInstallmentDto[],
  supersedesId: string | null,
) {
  const minor = installments.map((i) => ({
    due_on: i.due_on,
    amount_minor: toMinorUnits(i.amount, base.currency).toString(),
  }));
  const total = minor.reduce((acc, i) => acc + BigInt(i.amount_minor), 0n);
  return tx.finance_plan_agreements.create({
    data: {
      ...leafWhere(p),
      student_id: base.student_id,
      // PAYER-TEXT-1: successors keep whichever payer the terms already name.
      payer_ref: base.payer_ref,
      payer_text: base.payer_text ?? null,
      currency: base.currency,
      total_minor: total,
      installments: minor,
      supersedes_id: supersedesId,
      proposed_by: p.actorId,
    },
  });
}

/** Projects a plan row into its response DTO. */
export function planResponse(
  plan: finance_plan_agreements,
  state: string,
  replayed: boolean,
): FinanceAdjustmentsPlanResponseDto {
  const installments = (
    plan.installments as Array<{ due_on: string; amount_minor: string }>
  ).map((i) => ({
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
