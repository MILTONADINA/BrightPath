import { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  assertWithinHeadroom,
  exactMoney,
  semanticDigest,
} from '../finance-collection-intent.helper';
import type {
  FinanceLedgerReversalRequestDto,
  FinanceLedgerUnwindLineDto,
} from './dto/ledger-reversal.dto';
import { writeLedgerAudit } from './ledger-audit.helper';
import type {
  LedgerSettlementView,
  LedgerUnwindLine,
} from './ledger-headroom.helper';

type Tx = Prisma.TransactionClient;
const ZERO = new Prisma.Decimal(0);

/**
 * The stored JSON form of an unwind plan. Each line is copied into a plain
 * object so the value is a Prisma JSON array without any type assertion.
 */
export function unwindPlanJson(
  plan: LedgerUnwindLine[],
): Prisma.InputJsonArray {
  return plan.map(({ obligation_id, amount }) => ({ obligation_id, amount }));
}

/** Canonical, de-duplicated, sorted unwind plan with exact money. */
export function normalizeUnwindPlan(
  lines: FinanceLedgerUnwindLineDto[] | LedgerUnwindLine[] | undefined,
): LedgerUnwindLine[] {
  const seen = new Set<string>();
  return (lines ?? [])
    .map((line) => {
      if (seen.has(line.obligation_id)) {
        throw new DomainException(
          ErrorCode.VALIDATION_FIELD_INVALID,
          'Each obligation may appear only once in one unwind plan',
        );
      }
      seen.add(line.obligation_id);
      return {
        obligation_id: line.obligation_id,
        amount: exactMoney(line.amount).toFixed(2),
      };
    })
    .sort((a, b) => a.obligation_id.localeCompare(b.obligation_id));
}

export function reversalDigest(fields: {
  settlement_id: string;
  amount: string;
  currency: string;
  reason: string;
  unwind: LedgerUnwindLine[];
  origin: 'manual' | 'provider';
  evidence_ref?: string | null;
}): string {
  return semanticDigest('finance.reversal.record', {
    settlement_id: fields.settlement_id,
    amount: fields.amount,
    currency: fields.currency,
    reason: fields.reason,
    origin: fields.origin,
    evidence_ref: fields.evidence_ref ?? null,
    unwind: JSON.stringify(
      fields.unwind.map((l) => [l.obligation_id, l.amount]),
    ),
  });
}

/**
 * Conservation check for one reversal of `amount` on `settlement` (FR-028):
 * - the reversal never exceeds the settlement's reversible value
 *   (amount − applied returns − other pending returns);
 * - each unwind line is at most the net allocation of this settlement to that
 *   obligation;
 * - the plan covers exactly the part of the reversal that the unallocated
 *   value cannot absorb, and never unwinds more than the reversal itself.
 * `settlement` must be loaded excluding this reversal when deciding it.
 */
export async function assertReversalConserves(
  tx: Tx,
  args: {
    tenantId: string;
    settlement: LedgerSettlementView;
    amount: Prisma.Decimal;
    plan: LedgerUnwindLine[];
  },
): Promise<void> {
  const s = args.settlement;
  const reversible = s.amount.minus(s.returned).minus(s.reserved);
  assertWithinHeadroom(reversible, args.amount);
  let planned = ZERO;
  for (const line of args.plan) {
    const amount = new Prisma.Decimal(line.amount);
    const where = {
      tenant_id: args.tenantId,
      organization_id: s.organizationId,
      settlement_id: s.id,
      obligation_id: line.obligation_id,
    };
    const [allocated, unwound] = await Promise.all([
      tx.ledger_allocations.aggregate({
        where: { ...where, kind: 'allocate' },
        _sum: { amount: true },
      }),
      tx.ledger_allocations.aggregate({
        where: { ...where, kind: 'unwind' },
        _sum: { amount: true },
      }),
    ]);
    const net = new Prisma.Decimal(allocated._sum.amount ?? 0).minus(
      new Prisma.Decimal(unwound._sum.amount ?? 0),
    );
    assertWithinHeadroom(net, amount);
    planned = planned.plus(amount);
  }
  const shortfall = Prisma.Decimal.max(ZERO, args.amount.minus(s.unallocated));
  if (planned.lt(shortfall) || planned.gt(args.amount)) {
    throw new DomainException(
      ErrorCode.FINANCE_REVERSAL_UNWIND_REQUIRED,
      'The unwind plan must release at least the allocated value this ' +
        'reversal needs, and no more than the reversal',
      { required: shortfall.toFixed(2) },
    );
  }
}

/** Append one unwind fact per plan line, caused by the applied reversal. */
export async function appendReversalUnwinds(
  tx: Tx,
  args: {
    tenantId: string;
    settlement: LedgerSettlementView;
    reversalId: string;
    decisionIntentId: string;
    decisionDigest: string;
    actorId: string | null;
    plan: LedgerUnwindLine[];
  },
): Promise<void> {
  for (const line of args.plan) {
    const row = await tx.ledger_allocations.create({
      data: {
        tenant_id: args.tenantId,
        organization_id: args.settlement.organizationId,
        settlement_id: args.settlement.id,
        obligation_id: line.obligation_id,
        student_id: args.settlement.studentId,
        kind: 'unwind',
        amount: new Prisma.Decimal(line.amount),
        currency: args.settlement.currency,
        intent_id: args.decisionIntentId,
        semantic_digest: args.decisionDigest,
        cause_adjustment_id: args.reversalId,
        allocated_by: args.actorId,
        policy_ref: null,
      },
    });
    await writeLedgerAudit(tx, {
      tenantId: args.tenantId,
      actorId: args.actorId,
      resourceType: 'LedgerAllocation',
      resourceId: row.id,
      action: 'finance.settlement.allocation_unwound',
    });
  }
}

/** Row for one manual reversal request (requested; reserves its amount). */
export function manualReversalData(args: {
  tenantId: string;
  settlement: LedgerSettlementView;
  amount: Prisma.Decimal;
  dto: FinanceLedgerReversalRequestDto;
  plan: LedgerUnwindLine[];
  digest: string;
  actorId: string;
}): Prisma.ledger_adjustmentsUncheckedCreateInput {
  const s = args.settlement;
  return {
    tenant_id: args.tenantId,
    organization_id: s.organizationId,
    kind: 'reversal',
    origin: 'manual',
    source_id: s.id,
    settlement_id: s.id,
    student_id: s.studentId,
    payer_ref: s.payerRef,
    amount: args.amount,
    currency: args.dto.currency,
    status: 'requested',
    reason: args.dto.reason,
    headroom_ref: `settlement:${s.id}`,
    unwind_plan: unwindPlanJson(args.plan),
    intent_id: args.dto.intent_id,
    semantic_digest: args.digest,
    requested_by: args.actorId,
  };
}
